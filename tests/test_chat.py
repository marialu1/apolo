import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'tools'))
import chat

class Chat(unittest.TestCase):
    def test_split_never_cuts_a_sentence(self):
        text = "Thank you for your patience. Your order has not been collected yet. I can ask our teams to keep chasing it, or arrange a refund. Which would you prefer?"
        self.assertEqual(chat.to_chat(text, 14), ["Thank you for your patience. Your order has not been collected yet.", "I can ask our teams to keep chasing it, or arrange a refund.", "Which would you prefer?"])

    def test_a_conditional_instruction_counts_only_what_is_said(self):
        self.assertEqual(len(chat.words("Thank you. [IF IT IS A SET: Please send back the piece.]")), 7)

    def test_a_long_sentence_stays_long(self):
        self.assertEqual(len(chat.to_chat("One two three four five six seven eight nine ten.", 3)), 1)

    def test_greeting_and_placeholder_lines_are_dropped(self):
        self.assertEqual(chat.to_chat("Dear [customer name],\nThank you.\n[agent name]", 25), ["Thank you."])

    def test_a_line_that_starts_with_a_greeting_but_says_more_is_kept(self):
        self.assertEqual(chat.to_chat("Hi [customer name], just checking you're still with me.", 100), ["Hi [customer name], just checking you're still with me."])

    def test_the_target_packs_messages_shorter_than_the_maximum(self):
        text = "One two three four five. Six seven eight nine ten. Eleven twelve thirteen fourteen fifteen."
        D = {'meta': {'voice': {'chat_message_max_words': 100, 'chat_message_target_words': 10}}, 'notes': [{'id': 1, 'type': 'say', 'moment': 'ask', 'text': text}]}
        chat.derive_chat(D)
        self.assertEqual(len(D['notes'][0]['chat']), 2)

    def test_derive_uses_hand_written_chat_and_skips_internal_notes(self):
        D = {'meta': {'voice': {'chat_message_max_words': 5}}, 'notes': [
            {'id': 1, 'type': 'say', 'moment': 'ask', 'text': 'Thank you so much. Could you send a photo?'},
            {'id': 2, 'type': 'say', 'moment': 'ask', 'text': 'Thank you so much. Could you send a photo?', 'chat': ['Hello there.']},
            {'id': 3, 'type': 'say', 'moment': 'internal', 'text': 'Note for the next agent.'},
            {'id': 4, 'type': 'say', 'text': 'No moment, so not customer-facing.'},
            {'id': 5, 'type': 'how', 'moment': 'ask', 'text': 'A lupa.'}]}
        self.assertEqual(chat.derive_chat(D), 1)
        self.assertEqual(D['notes'][0]['chat'], ['Thank you so much.', 'Could you send a photo?'])
        self.assertEqual(D['notes'][1]['chat'], ['Hello there.'])
        self.assertNotIn('chat', D['notes'][2]); self.assertNotIn('chat', D['notes'][3]); self.assertNotIn('chat', D['notes'][4])

if __name__ == '__main__':
    unittest.main()
