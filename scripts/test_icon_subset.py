import importlib.util
from pathlib import Path
import tempfile
import unittest

SPEC = importlib.util.spec_from_file_location('home_fonts', Path(__file__).with_name('generate_home_fonts.py'))
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class IconSubsetTests(unittest.TestCase):
    def test_production_literals_and_codepoints_are_covered_without_vendor_or_test_noise(self):
        collect = getattr(MODULE, 'collect_icon_names', None)
        self.assertTrue(callable(collect), 'generate a conservative subset from production sources')
        with tempfile.TemporaryDirectory() as name:
            root = Path(name)
            (root / 'index.html').write_text('<span class="material-symbols-outlined">shopping_cart</span>&#xe87d;', encoding='utf-8')
            (root / 'js').mkdir()
            (root / 'js/view.js').write_text("const icon = active ? 'favorite' : 'settings';", encoding='utf-8')
            (root / 'js/vendor').mkdir()
            (root / 'js/vendor/sdk.js').write_text('accessibility_new', encoding='utf-8')
            (root / 'tests').mkdir()
            (root / 'tests/mock.js').write_text('screen_rotation_up', encoding='utf-8')
            codepoints = 'shopping_cart e8cc\nfavorite e87d\nsettings e8b8\naccessibility_new e92c\nscreen_rotation_up f678\n'
            self.assertEqual(collect(root, codepoints), ['favorite', 'settings', 'shopping_cart'])

    def test_empty_or_unrecognized_input_cannot_replace_a_working_icon_font(self):
        collect = getattr(MODULE, 'collect_icon_names', None)
        self.assertTrue(callable(collect), 'generate a verified nonempty subset')
        with tempfile.TemporaryDirectory() as name:
            root = Path(name)
            (root / 'index.html').write_text('no_icon_here', encoding='utf-8')
            with self.assertRaises(ValueError):
                collect(root, 'favorite e87d\n')


if __name__ == '__main__':
    unittest.main()
