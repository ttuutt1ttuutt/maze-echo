"""Inline the shared topology for tests that load Classic without a server."""
from pathlib import Path

root = Path(__file__).resolve().parents[1]
classic_html = (root / "classic.html").read_text().replace(
    '<script src="maze.js"></script>', '<script>' + (root / "maze.js").read_text() + '</script>'
)
