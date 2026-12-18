import copy, json, os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'tools'))
from validate_data import validate
import variables

DEMO = json.load(open(os.path.join(os.path.dirname(__file__), 'fixtures', 'mini.json'), encoding='utf-8'))

class Validate(unittest.TestCase):
    def test_demo_is_clean(self):
        err, warn = validate(DEMO)
        self.assertEqual(err, [])

    def test_missing_before_card(self):
        D = copy.deepcopy(DEMO); D['cards'] = [c for c in D['cards'] if c['type'] != 'before']
        self.assertTrue(any('before' in e for e in validate(D)[0]))

    def test_dangling_link(self):
        D = copy.deepcopy(DEMO); D['links'].append({'from': 2, 'to': 99, 'label': 'x', 'order': 3, 'hint': '', 'sets': None})
        self.assertTrue(any('99' in e for e in validate(D)[0]))

    def test_question_with_one_output(self):
        D = copy.deepcopy(DEMO); D['links'] = [l for l in D['links'] if l['to'] != 4]
        self.assertTrue(any('outputs' in e for e in validate(D)[0]))

    def test_question_with_too_many_outputs(self):
        D = copy.deepcopy(DEMO)
        for i in range(10, 14):
            D['cards'].append({'id': i, 'type': 'answer', 'title': f'a{i}', 'text': '1. x', 'cat': None, 'override': None})
            D['links'].append({'from': 2, 'to': i, 'label': 'x', 'order': i, 'hint': '', 'sets': None})
        self.assertTrue(any('outputs' in e for e in validate(D)[0]))

    def test_step_that_does_not_exist(self):
        D = copy.deepcopy(DEMO); D['card_notes'].append({'card': 4, 'note': 1, 'order': 1, 'step': 7})
        self.assertTrue(any('no step 7' in e for e in validate(D)[0]))

    def test_unreachable_card(self):
        D = copy.deepcopy(DEMO); D['cards'].append({'id': 20, 'type': 'answer', 'title': 'lost', 'text': '1. x', 'cat': None, 'override': None})
        self.assertTrue(any('not reachable' in e for e in validate(D)[0]))


class Rules(unittest.TestCase):
    def data(self):
        D = copy.deepcopy(DEMO)
        D['meta']['vars'] = {'brands': ['A', 'B', 'C'], 'limit': '50 USD'}
        D['cards'][1]['text'] = 'Not for <<brands>> (<<brands:comma>>). Up to <<limit>>.'
        return D

    def test_tags_are_replaced_once_for_everywhere(self):
        R = variables.resolve(self.data())
        self.assertEqual(R['cards'][1]['text'], 'Not for A, B and C (A, B, C). Up to 50 USD.')

    def test_a_shorter_list_still_reads_well(self):
        D = self.data(); D['meta']['vars']['brands'] = ['A', 'B']
        self.assertIn('Not for A and B (A, B)', variables.resolve(D)['cards'][1]['text'])
        D['meta']['vars']['brands'] = ['A']
        self.assertIn('Not for A (A)', variables.resolve(D)['cards'][1]['text'])

    def test_clean_when_used_correctly(self):
        self.assertEqual(validate(self.data())[0], [])

    def test_unknown_tag(self):
        D = self.data(); D['cards'][1]['text'] += ' <<nope>>'
        self.assertTrue(any('nope' in e for e in validate(D)[0]))

    def test_list_copied_by_hand(self):
        D = self.data(); D['cards'][1]['text'] += ' Also A, B and C.'
        self.assertTrue(any('by hand' in e for e in validate(D)[0]))

    def test_unused_rule_is_a_warning(self):
        D = self.data(); D['meta']['vars']['other'] = 'x'
        err, warn = validate(D)
        self.assertEqual(err, []); self.assertTrue(any('other' in w for w in warn))

    def test_tags_inside_nested_texts(self):
        D = self.data()
        D['notes'][0]['mini'] = {'pick': [{'k': 'Below <<limit>>'}, {'k': 'Up to <<brands>>'}]}
        R = variables.resolve(D)
        self.assertEqual([p['k'] for p in R['notes'][0]['mini']['pick']], ['Below 50 USD', 'Up to A, B and C'])


class SayNotes(unittest.TestCase):
    def data(self, **note):
        D = copy.deepcopy(DEMO)
        D['notes'].append(dict({'id': 9001, 'type': 'say', 'title': 'What to say: x', 'text': 'Thank you.', 'check': False, 'media': '', 'mini': None, 'src': None}, **note))
        return D

    def test_a_what_to_say_without_a_moment_is_a_warning(self):
        err, warn = validate(self.data())
        self.assertEqual(err, []); self.assertTrue(any('9001' in w and 'no moment' in w for w in warn))

    def test_unknown_moment_is_an_error(self):
        self.assertTrue(any('unknown moment' in e for e in validate(self.data(moment='nope'))[0]))

    def test_known_moment_is_clean(self):
        err, warn = validate(self.data(moment='ask'))
        self.assertEqual(err, []); self.assertFalse(any('9001' in w and 'no moment' in w for w in warn))

    def test_a_global_voice_note_needs_no_card(self):
        warn = validate(self.data(moment='hold', scope='global'))[1]
        self.assertFalse(any('9001' in w and 'not linked' in w for w in warn))
        warn = validate(self.data(moment='hold'))[1]
        self.assertTrue(any('9001' in w and 'not linked' in w for w in warn))

    def test_variants_must_be_lists_of_message_lists(self):
        self.assertEqual(validate(self.data(moment='ask', scope='global', variants=[['Thank you.'], ['Thanks.', 'Bye.']]))[0], [])
        for bad in ('text', ['text'], [[]], [['ok', '']]):
            self.assertTrue(any('variants must be' in e for e in validate(self.data(moment='ask', variants=bad))[0]), bad)

    def test_chat_must_be_a_list_of_messages(self):
        self.assertTrue(any('chat must be' in e for e in validate(self.data(moment='ask', chat='one string'))[0]))
        self.assertTrue(any('chat must be' in e for e in validate(self.data(moment='ask', chat=['ok', '']))[0]))
        self.assertEqual(validate(self.data(moment='ask', chat=['Thank you.', 'Anything else?']))[0], [])


    def test_situations_must_be_a_list_of_text(self):
        D = copy.deepcopy(DEMO); D['cards'][2]['situations'] = 'not a list'
        self.assertTrue(any('situations' in e for e in validate(D)[0]))

    def test_situations_ok(self):
        D = copy.deepcopy(DEMO); D['cards'][2]['situations'] = ['customer asks for the information']
        self.assertEqual(validate(D)[0], [])

if __name__ == '__main__':
    unittest.main()
