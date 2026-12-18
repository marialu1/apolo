import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'tools'))
import plain_lint as p

BOOK = p.load_book(os.path.join(os.path.dirname(__file__), '..', 'data', 'plain-demo.json'))
TERMS = {'sla'}
def rules(text): return {h['rule'] for h in p.lint_text(text, BOOK, TERMS)}

class PlainLint(unittest.TestCase):
    def test_short_clear_text_passes(self):
        self.assertEqual(rules('Check the last scan. Send the case to the SLA team.'), set())

    def test_long_sentence_is_flagged(self):
        self.assertIn('LONG', rules('Check the last scan and then look at the customer history and after that the notes and then decide what to do next'))

    def test_acronym_not_in_glossary_is_an_error(self):
        hits = p.lint_text('Send it to the XYZ team.', BOOK, TERMS)
        self.assertTrue(any(h['rule'] == 'ACRONYM' and h['severity'] == 'error' for h in hits))

    def test_acronym_in_glossary_passes(self):
        self.assertNotIn('ACRONYM', rules('Send it to the SLA team.'))

    def test_template_lines_are_skipped(self):
        self.assertNotIn('ACRONYM', rules('CUSTOMER :: WRONG - XYZ'))

    def test_avoid_phrase(self):
        self.assertIn('P1', rules('Open it in order to check.'))

    def test_rules_come_from_the_book(self):
        book = {'limits': {'sentence_max_words': 3}}
        self.assertTrue(p.lint_text('One two three four.', book, set()))

    def test_ids_filter(self):
        self.assertEqual(p.parse_ids('157-159,22'), {157, 158, 159, 22})

if __name__ == '__main__':
    unittest.main()
