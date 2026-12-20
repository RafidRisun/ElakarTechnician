"""Compatibility entry point for installations that still invoke python service.py."""

from elakar_learning.cli import main

if __name__ == "__main__":
    main()
