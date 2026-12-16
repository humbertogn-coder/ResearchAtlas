"""Checks that tie the lessons to their code and keep the two languages in step.

1. The first ```text block of a lesson's Example section is exactly what its example
   script prints, so the numbers a learner reads are the numbers the code produces.
2. A Spanish file (<slug>.es.md) has the same four sections, the same example
   placeholders, the same interactive figures and the same output blocks as the
   English one, so a translation cannot silently drift from the tested content.
"""

import pathlib
import re
import subprocess
import sys
import unittest

LESSONS = pathlib.Path(__file__).resolve().parent.parent / "lessons"
EXAMPLES = pathlib.Path(__file__).resolve().parent

# Lessons whose first text block is input data, not program output.
INPUT_BLOCKS = {"python-and-linux-first-steps"}


def sections(text: str) -> dict[str, str]:
    body = text.split("\n---\n", 1)[1] if text.startswith("---\n") else text
    parts = re.split(r"^## (Concept|Theory|Code|Example)\s*$", body, flags=re.M)
    return {parts[i]: parts[i + 1] for i in range(1, len(parts) - 1, 2)}


def text_blocks(markdown: str) -> list[str]:
    return [block.strip("\n") for block in re.findall(r"```text\n(.*?)\n```", markdown, re.S)]


class LessonConsistencyTests(unittest.TestCase):
    def test_example_output_matches_the_script(self):
        checked = 0
        for path in sorted(LESSONS.glob("*.md")):
            if path.name.endswith(".es.md") or path.stem in INPUT_BLOCKS:
                continue
            text = path.read_text(encoding="utf-8")
            scripts = re.findall(r"\{\{example:([a-z0-9_]+\.py)\}\}", text)
            blocks = text_blocks(sections(text).get("Example", ""))
            if not scripts or not blocks:
                continue
            with self.subTest(lesson=path.stem):
                result = subprocess.run([sys.executable, scripts[0]], cwd=EXAMPLES, capture_output=True, text=True, check=True)
                self.assertEqual(blocks[0], result.stdout.rstrip("\n"))
                checked += 1
        self.assertGreater(checked, 20)

    def test_spanish_files_mirror_the_english_ones(self):
        pairs = sorted(LESSONS.glob("*.es.md"))
        self.assertGreater(len(pairs), 0)
        for spanish_path in pairs:
            english_path = spanish_path.with_name(spanish_path.name.replace(".es.md", ".md"))
            with self.subTest(lesson=english_path.stem):
                self.assertTrue(english_path.exists(), "a translation needs its English lesson")
                english, spanish = sections(english_path.read_text(encoding="utf-8")), sections(spanish_path.read_text(encoding="utf-8"))
                self.assertEqual(sorted(english), sorted(spanish))
                for key in english:
                    for pattern in (r"\{\{example:[^}]+\}\}", r"\{\{widget:[^}]+\}\}"):
                        self.assertEqual(re.findall(pattern, english[key]), re.findall(pattern, spanish[key]), f"{key}: {pattern}")
                    self.assertEqual(text_blocks(english[key]), text_blocks(spanish[key]), f"{key}: output blocks")


if __name__ == "__main__":
    unittest.main()
