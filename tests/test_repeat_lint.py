import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'tools'))
import repeat_lint as r

def card(i, typ, title, text='', asks=None):
    c = {'id': i, 'type': typ, 'title': title, 'text': text}
    if asks: c['asks'] = asks
    return c
def link(a, b, label='x'): return {'from': a, 'to': b, 'label': label, 'order': 1}
BOOK = {'require_asks': [[1, 99]], 'allow_repeat': [], 'similar': {'title_identical': True, 'options_overlap_min': 0.6, 'severity': 'warn'}, 'allow_similar': [], 'same_steps': True, 'same_steps_min_words': 4}
def rules(D, book=BOOK): return [h['rule'] for h in r.lint_data(D, book)]

class RepeatLint(unittest.TestCase):
    def test_clean_guide(self):
        D = {'cards': [card(1, 'theme', 'T'), card(2, 'question', 'Q one', asks='a'), card(3, 'answer', 'A', '1. do the thing now please')], 'links': [link(1, 2), link(2, 3)]}
        self.assertEqual(rules(D), [])

    def test_missing_asks(self):
        D = {'cards': [card(1, 'theme', 'T'), card(2, 'question', 'Q one')], 'links': [link(1, 2)]}
        self.assertIn('ASKS_MISSING', rules(D))

    def test_same_fact_in_two_cards(self):
        D = {'cards': [card(1, 'theme', 'T'), card(2, 'question', 'Q1', asks='country'), card(3, 'question', 'Q2', asks='country')], 'links': [link(1, 2), link(2, 3)]}
        self.assertIn('ASKS_TWICE', rules(D))

    def test_same_fact_twice_on_a_path(self):
        D = {'cards': [card(1, 'theme', 'T'), card(2, 'question', 'Q1', asks='country'), card(3, 'question', 'Q2', asks='country')], 'links': [link(1, 2), link(2, 3)]}
        self.assertIn('ASKS_ON_PATH', rules(D))

    def test_allowed_repeat(self):
        D = {'cards': [card(1, 'theme', 'T'), card(2, 'question', 'Q1', asks='class'), card(3, 'question', 'Q2', asks='class')], 'links': [link(1, 2), link(2, 3)]}
        book = dict(BOOK, allow_repeat=[{'asks': 'class', 'why': 'test'}])
        self.assertNotIn('ASKS_TWICE', rules(D, book)); self.assertNotIn('ASKS_ON_PATH', rules(D, book))

    def test_same_title_without_declaration(self):
        D = {'cards': [card(1, 'theme', 'T'), card(2, 'question', 'Where is it?', asks='a'), card(3, 'question', 'Where is it?', asks='b')], 'links': []}
        self.assertIn('SAME_TITLE', rules(D, dict(BOOK, require_asks=[])))

    def test_allowed_title(self):
        D = {'cards': [card(2, 'question', 'Where is it?'), card(3, 'question', 'Where is it?')], 'links': []}
        book = dict(BOOK, require_asks=[], allow_similar=[{'title': 'Where is it?', 'why': 'test'}])
        self.assertNotIn('SAME_TITLE', rules(D, book))

    def test_same_steps_are_info(self):
        D = {'cards': [card(2, 'answer', 'A', '1. open a child case to DS now'), card(3, 'answer', 'B', '1. open a child case to DS now')], 'links': []}
        hits = r.lint_data(D, dict(BOOK, require_asks=[]))
        self.assertTrue(any(h['rule'] == 'SAME_STEPS' and h['severity'] == 'info' for h in hits))

if __name__ == '__main__':
    unittest.main()
