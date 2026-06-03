import asyncio
import io
import shutil
import tempfile
from pathlib import Path
from typing import Any

import pikepdf
from PIL import Image

from ...logging import get_logger
from ...schemas.documents import CompressionLevel, PdfCompressOptions, PdfCompressResult
from .base import PdfToolService
from .exceptions import PdfProcessingError

logger = get_logger("api.services.pdf_compress")

# JPEG-качество пережатия изображений по уровню (чем ниже — тем меньше файл).
_IMAGE_QUALITY: dict[CompressionLevel, int] = {
    CompressionLevel.LOW: 85,
    CompressionLevel.MEDIUM: 65,
    CompressionLevel.HIGH: 45,
    CompressionLevel.EXTREME: 30,
}
_GS_TIMEOUT_SECONDS = 60


def _unlink_all(paths: list[str]) -> None:
    """Удаляет временные файлы (выполняется в потоке, вне event loop)."""
    for path in paths:
        Path(path).unlink(missing_ok=True)


class PdfCompressService(PdfToolService[PdfCompressOptions, tuple[bytes, PdfCompressResult]]):
    """Сжатие PDF: pikepdf (структура + пережатие картинок) и ghostscript (extreme)."""

    tool_slug = "pdf-compress"

    def _load_options(self, raw: dict[str, Any]) -> PdfCompressOptions:
        return PdfCompressOptions.model_validate(raw)

    def _dump_options(self, options: PdfCompressOptions) -> dict[str, Any]:
        return options.model_dump(mode="json")

    async def _process(
        self, files: list[bytes], options: PdfCompressOptions
    ) -> tuple[bytes, PdfCompressResult]:
        input_data = files[0]
        input_size = len(input_data)

        use_gs = options.level == CompressionLevel.EXTREME or options.grayscale
        if use_gs and shutil.which("gs"):
            output_data = await self._compress_with_ghostscript(input_data, options)
        else:
            if use_gs:
                logger.warning("pdf_compress.gs_unavailable_fallback_pikepdf")
            output_data = await asyncio.to_thread(self._compress_with_pikepdf, input_data, options)

        # Не делаем хуже: если результат не меньше — возвращаем исходник.
        already_compressed = len(output_data) >= input_size
        if already_compressed:
            output_data = input_data

        output_size = len(output_data)
        ratio = round((1 - output_size / input_size) * 100, 1) if input_size else 0.0
        return output_data, PdfCompressResult(
            input_size=input_size,
            output_size=output_size,
            compression_ratio=max(ratio, 0.0),
            already_compressed=already_compressed,
        )

    # --- pikepdf ----------------------------------------------------------

    def _compress_with_pikepdf(self, data: bytes, opts: PdfCompressOptions) -> bytes:
        with pikepdf.open(io.BytesIO(data)) as pdf:
            if opts.remove_metadata:
                self._strip_metadata(pdf)
            if opts.optimize_images:
                self._optimize_images(pdf, _IMAGE_QUALITY[opts.level])

            output = io.BytesIO()
            pdf.save(
                output,
                compress_streams=True,
                stream_decode_level=pikepdf.StreamDecodeLevel.generalized,
                object_stream_mode=pikepdf.ObjectStreamMode.generate,
                recompress_flate=True,
                linearize=False,
            )
            return output.getvalue()

    @staticmethod
    def _strip_metadata(pdf: pikepdf.Pdf) -> None:
        with pdf.open_metadata() as meta:
            meta.clear()
        if "/Metadata" in pdf.Root:
            del pdf.Root.Metadata
        # docinfo: чистим стандартные поля.
        for key in list(pdf.docinfo.keys()):
            del pdf.docinfo[key]

    @staticmethod
    def _optimize_images(pdf: pikepdf.Pdf, quality: int) -> None:
        """Пережимает встроенные растровые изображения в JPEG (best-effort)."""
        for page in pdf.pages:
            for name, raw in list(page.images.items()):
                try:
                    pdf_image = pikepdf.PdfImage(raw)
                    pil_image = pdf_image.as_pil_image()
                    if pil_image.mode not in ("RGB", "L"):
                        pil_image = pil_image.convert("RGB")
                    buf = io.BytesIO()
                    pil_image.save(buf, format="JPEG", quality=quality, optimize=True)
                    jpeg = buf.getvalue()
                    # Заменяем только если стало меньше.
                    if len(jpeg) < len(bytes(raw.read_raw_bytes())):
                        page.images[name].write(jpeg, filter=pikepdf.Name("/DCTDecode"))
                except (
                    OSError,
                    ValueError,
                    NotImplementedError,
                    Image.DecompressionBombError,
                    pikepdf.PdfError,
                    pikepdf.DependencyError,
                ):
                    # Картинку, которую не удалось переоткрыть/декодировать/пережать (включая
                    # JBIG2 без внешнего jbig2dec), пропускаем — оптимизация best-effort.
                    continue

    # --- ghostscript ------------------------------------------------------

    async def _compress_with_ghostscript(self, data: bytes, opts: PdfCompressOptions) -> bytes:
        input_path: str | None = None
        output_path: str | None = None
        try:
            with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as in_f:
                in_f.write(data)
                input_path = in_f.name
            output_path = input_path.replace(".pdf", "-out.pdf")

            args = [
                "gs",
                "-sDEVICE=pdfwrite",
                "-dCompatibilityLevel=1.4",
                "-dPDFSETTINGS=/screen",
                "-dNOPAUSE",
                "-dQUIET",
                "-dBATCH",
            ]
            if opts.grayscale:
                args += [
                    "-sColorConversionStrategy=Gray",
                    "-dProcessColorModel=/DeviceGray",
                ]
            args += [f"-sOutputFile={output_path}", input_path]

            proc = await asyncio.create_subprocess_exec(
                *args,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            try:
                _, stderr = await asyncio.wait_for(proc.communicate(), timeout=_GS_TIMEOUT_SECONDS)
            except TimeoutError as exc:
                proc.kill()
                await proc.wait()
                raise PdfProcessingError("Ghostscript превысил таймаут") from exc

            if proc.returncode != 0:
                detail = stderr.decode(errors="replace")[:500]
                logger.error("pdf_compress.gs_failed", detail=detail)
                raise PdfProcessingError(f"Ghostscript failed: {detail}")

            return await asyncio.to_thread(Path(output_path).read_bytes)
        finally:
            paths = [p for p in (input_path, output_path) if p]
            if paths:
                await asyncio.to_thread(_unlink_all, paths)
