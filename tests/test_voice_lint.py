import json, os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'tools'))
import voice_lint as v

BOOK = v.load_book(os.path.join(os.path.dirname(__file__), '..', 'data', 'voice-demo.json'))
BOOK['no_ack_moments'] = ['boundary']
def rules(text, kind='email'): return {h['rule'] for h in v.lint_text(text, BOOK, kind)}

class VoiceLint(unittest.TestCase):
    def test_clean_line_passes(self):
        self.assertEqual(rules("I'm sorry for the wait. I can ask our team to keep chasing it, or arrange a refund. Which would you prefer?"), set())

    def test_banned_phrase_is_an_error(self):
        hits = v.lint_text("Thank you. That is against policy.", BOOK)
        self.assertTrue(any(h['rule'] == 'B1' and h['severity'] == 'error' for h in hits))

    def test_avoid_is_a_warning(self):
        hits = v.lint_text("Unfortunately, the parcel is late. What I can do is chase it.", BOOK)
        self.assertTrue(any(h['rule'] == 'A1' and h['severity'] == 'warn' for h in hits))

    def test_emoji_is_an_error(self):
        self.assertIn('EMOJI', rules("Thank you so much \U0001F60A"))

    def test_refusal_without_alternative(self):
        self.assertIn('NEG_NO_ALT', rules("Thank you. I cannot refund this order."))

    def test_refusal_with_alternative_is_fine(self):
        self.assertNotIn('NEG_NO_ALT', rules("Thank you. I cannot refund this order, but I can offer a credit."))

    def test_first_sentence_without_acknowledgement(self):
        self.assertIn('NO_ACK_FIRST', rules("The parcel is late. I am sorry."))

    def test_a_boundary_line_is_not_expected_to_open_with_an_acknowledgement(self):
        line = 'Partner sellers set their own prices.'
        self.assertIn('NO_ACK_FIRST', {h['rule'] for h in v.lint_text(line, BOOK)})
        self.assertNotIn('NO_ACK_FIRST', {h['rule'] for h in v.lint_text(line, BOOK, moment='boundary')})

    def test_greeting_and_placeholders_are_ignored(self):
        self.assertNotIn('NO_ACK_FIRST', rules("Dear [customer name],\n[agent name]\nThank you for your patience."))

    def test_hand_written_number(self):
        self.assertIn('HAND_NUMBER', rules("Thank you. It takes up to 14 days."))
        self.assertNotIn('HAND_NUMBER', rules("Thank you. It takes up to <<refund_days>>."))

    def test_chat_message_length_and_count(self):
        long = "Thank you so much for getting in touch with us today about your order and everything else that happened this week and also last week when the courier tried twice." * 4
        self.assertIn('CHAT_LONG', rules(long, 'chat'))
        self.assertIn('CHAT_MANY', rules("Thank you.\nThank you.\nThank you.\nThank you.", 'chat'))

    def test_suggest_swaps_keep_capital_letters(self):
        new, changes = v.suggest("You must send a photo. Unfortunately it is late.", BOOK)
        self.assertEqual(new, "It would help me if you could send a photo. I want to be transparent: it is late.")
        self.assertEqual(len(changes), 2)

    def test_to_chat_never_cuts_a_sentence(self):
        msgs = v.to_chat("Thank you for your patience. Your order has not been collected yet. I can ask our teams to keep chasing it, or arrange a refund. Which would you prefer?", 14)
        self.assertEqual(msgs, ["Thank you for your patience. Your order has not been collected yet.", "I can ask our teams to keep chasing it, or arrange a refund.", "Which would you prefer?"])

    def test_variants_are_checked_with_the_same_rules(self):
        D = {'notes': [{'id': 5, 'type': 'say', 'moment': 'update', 'title': 'What to say: v', 'text': 'Thank you.', 'variants': [['Thank you.'], ['That is against policy.']]}]}
        hits = v.lint_data(D, BOOK)
        self.assertTrue(any('variant 2' in h['title'] for h in hits))
        self.assertFalse(any('variant 1' in h['title'] for h in hits))

    def test_lint_data_reads_say_notes_and_chat_and_templates_only_when_asked(self):
        D = {'notes': [
            {'id': 1, 'type': 'say', 'title': 'What to say: x', 'text': 'That is against policy.'},
            {'id': 2, 'type': 'say', 'title': 'Template: y', 'text': 'Dear [name],\nThank you for waiting.'},
            {'id': 3, 'type': 'how', 'title': 'a lupa', 'text': 'against policy'},
            {'id': 4, 'type': 'say', 'moment': 'update', 'title': 'What to say: z', 'text': 'Thank you.', 'chat': ['Thank you!!']}]}
        f = v.lint_data(D, BOOK)
        self.assertEqual({h['id'] for h in f}, {1, 4})
        D['notes'][1]['text'] = 'That is against policy.'
        self.assertEqual({h['id'] for h in v.lint_data(D, BOOK)}, {1, 4})
        self.assertEqual({h['id'] for h in v.lint_data(D, BOOK, include_templates=True)}, {1, 2, 4})

if __name__ == '__main__':
    unittest.main()
