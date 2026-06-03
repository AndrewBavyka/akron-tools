from api.services.errors import compute_fingerprint


def test_same_error_same_fingerprint() -> None:
    fp1 = compute_fingerprint("frontend", "TypeError: x is undefined", "at foo\nat bar\nat baz")
    fp2 = compute_fingerprint("frontend", "TypeError: x is undefined", "at foo\nat bar\nat baz")
    assert fp1 == fp2
    assert len(fp1) == 64


def test_numbers_uuids_normalized_into_same_group() -> None:
    # Разные числа/адреса/uuid в сообщении не должны плодить разные группы.
    fp1 = compute_fingerprint("backend", "row 42 failed at 0xABCD", None)
    fp2 = compute_fingerprint("backend", "row 99 failed at 0x1234", None)
    assert fp1 == fp2


def test_different_source_different_fingerprint() -> None:
    fp_front = compute_fingerprint("frontend", "Boom", None)
    fp_back = compute_fingerprint("backend", "Boom", None)
    assert fp_front != fp_back


def test_different_message_different_fingerprint() -> None:
    assert compute_fingerprint("backend", "disk full", None) != compute_fingerprint(
        "backend", "permission denied", None
    )
