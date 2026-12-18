/* Apolo demo data. Everything here is invented: the shop, the articles and the rules.
   In the pilot, one spreadsheet is the single source; this file stands in for it. */
(function (root) {
  'use strict';
  var DATA = {
    shop: 'Maison Demo',
    start: 'q_problem',
    cards: {
      // White cards ask a question. Each option points to the next card.
      q_problem: { kind: 'question', text: 'What went wrong with the order?', options: [
        { label: 'It is late', to: 'q_transit' },
        { label: 'An item arrived damaged', to: 'q_box' },
        { label: 'The parcel is lost', to: 'a_lost' },
        { label: 'Wrong item received', to: 'a_wrong' }
      ]},
      q_transit: { kind: 'question', text: 'Does the carrier still show the parcel in transit?', options: [
        { label: 'Yes, in transit', to: 'a_late_transit' },
        { label: 'No, it says delivered', to: 'a_late_delivered' }
      ]},
      q_box: { kind: 'question', text: 'Is the damage visible on the outside of the box?', options: [
        { label: 'Yes', to: 'a_damaged_box' },
        { label: 'No, only the item', to: 'a_damaged_item' }
      ]},
      // Black cards answer: one action, who it goes to, the steps, the wording, the source.
      a_late_transit: { kind: 'answer', title: 'Apologise and give a new delivery estimate', goes: 'Agent',
        steps: ['Open the carrier tracking.', 'If the estimate passed more than 3 working days ago, open a carrier inquiry.', 'Tell the customer the new estimate.'],
        message: 'I am sorry your order is late. The carrier now estimates delivery by the date below, and I will follow it up for you.',
        source: { article: 'D-101 Delivery delays', version: 'v3' }, keywords: 'late delay slow transit carrier tracking' },
      a_late_delivered: { kind: 'answer', title: 'Open a delivered-but-not-received investigation', goes: 'Carrier team',
        steps: ['Ask the customer to check with neighbours and the building.', 'If it is still missing after 2 working days, open the investigation.', 'Confirm the next update date.'],
        message: 'Thank you for checking. I am opening an investigation with the carrier and will update you by the date below.',
        source: { article: 'D-104 Delivered, not received', version: 'v2' }, keywords: 'delivered missing not received neighbour' },
      a_lost: { kind: 'answer', title: 'Replace or refund once the carrier confirms the loss', goes: 'Agent',
        steps: ['Check the carrier has confirmed the parcel is lost.', 'Offer a replacement or a refund, the customer chooses.', 'Log the outcome on the case.'],
        message: 'I am very sorry. The carrier has confirmed the parcel is lost, so I can send a replacement or refund you. Which do you prefer?',
        source: { article: 'D-110 Lost parcels', version: 'v4' }, keywords: 'lost missing parcel never arrived refund replacement' },
      a_wrong: { kind: 'answer', title: 'Arrange a free return and send the right item', goes: 'Agent',
        steps: ['Confirm the item received against the order.', 'Send a free return label.', 'Ship the correct item when the return is scanned.'],
        message: 'I am sorry you received the wrong item. I have sent a free return label and will ship the right one as soon as it is scanned.',
        source: { article: 'D-120 Wrong item', version: 'v1' }, keywords: 'wrong item mistake return exchange' },
      a_damaged_box: { kind: 'answer', title: 'Ask for photos of the box and the item, then replace', goes: 'Agent',
        steps: ['Ask for one photo of the box and one of the item.', 'Replace the item. No return needed under the demo limit.', 'Log the photos on the case.'],
        message: 'I am sorry it arrived damaged. Could you send a photo of the box and of the item? I will arrange a replacement straight away.',
        source: { article: 'D-130 Damaged in transit', version: 'v2' }, keywords: 'damaged broken box crushed photos replacement' },
      // No article exists yet: the card is allowed to exist only because it says so out loud.
      a_damaged_item: { kind: 'answer', title: 'To confirm: no article covers this case yet', goes: 'Your lead',
        steps: ['Ask for photos of the item.', 'Do not promise a replacement or a refund yet.', 'Ask your lead which article applies.'],
        message: 'Thank you for the details. I am checking the right next step with my team and will come back to you shortly.',
        source: null, toConfirm: true, keywords: 'damaged item inside packing unknown' }
    }
  };
  root.ApoloData = DATA;
  if (typeof module !== 'undefined') module.exports = DATA;
})(typeof globalThis !== 'undefined' ? globalThis : this);
