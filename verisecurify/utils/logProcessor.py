import re
import sys

pattern = re.compile(r"^[A-Za-z0-9:.\-]+$")


def sanitize(value):
    if value is None:
        return ""
    text = str(value)
    if not pattern.fullmatch(text):
        return ""
    return text


def main():
    try:
        ip_value = sanitize(sys.argv[1] if len(sys.argv) > 1 else "")
        ts_value = sanitize(sys.argv[2] if len(sys.argv) > 2 else "")
        with open("ip-log.txt", "a", encoding="utf-8") as handle:
            handle.write(f"{ip_value}|{ts_value}\n")
    except OSError:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
