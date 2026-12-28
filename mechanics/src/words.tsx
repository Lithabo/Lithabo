import type { User } from './auth.ts';
import { Page } from './ui.tsx';
export const RULES = '2026-12-28';
type B = { user: User | null };
export const Help = (b: B) => <Page title="Help" index {...b}><article class="w read"><h1>Help</h1>
  <h2>I booked. What happens now?</h2><p>The workshop phones or messages you to agree on a day. A request is not a booking until the workshop confirms it. Your private page shows each step.</p>
  <h2>I lost my private page</h2><p>Ask the workshop to send you the link again. They can do it from their side in a few seconds.</p>
  <h2>The price changed</h2><p>A workshop cannot change a price you have already seen. If something else turns up, it has to send you a new price, and you can say no.</p>
  <h2>I said no to the price</h2><p>No repair starts. Ask the workshop if there is a charge for looking at the car. It should tell you before you drop the car off.</p>
  <h2>How do I pay?</h2><p>You pay the workshop directly when you collect your car. This site does not take payments.</p>
  <h2>Something went wrong with my repair</h2><p>Speak to the workshop first. If that does not help, email <a href="mailto:info@libotech.ai">info@libotech.ai</a> or phone <a href="tel:0764746836">076 474 6836</a> with your job number.</p></article></Page>;
export const Privacy = (b: B) => <Page title="Privacy" index {...b}><article class="w read"><h1>Privacy</h1><p class="lead">Lithabo Holdings runs Mfana's Mechanic. This page says what we keep about you and why, as the Protection of Personal Information Act asks.</p>
  <h2>If you book a repair</h2><p>We keep your name, phone number, your car's details, the problem you described, the prices you were sent and what you answered, with the date and time. The workshop you chose sees this. Other workshops cannot.</p><p>Anybody who has the link to your private page can open it, so share it only with people you trust.</p>
  <h2>If you write a review</h2><p>We show your first name, the kind of repair, your stars and your words.</p>
  <h2>If you list a workshop</h2><p>We show your workshop's name, address, phone number, hours and prices to everybody. We also keep your name, your email and a scrambled form of your password that nobody can read.</p>
  <h2>If you book a demo</h2><p>We keep your name, phone number, workshop, town and what you asked to see, so that we can phone you. Only we see it.</p>
  <h2>Who else handles it</h2><p>Vercel runs the website and Neon keeps the database, on computers in Germany. We do not sell your information.</p>
  <h2>Cookies</h2><p>We use one, to keep workshops logged in. There are no advertising or tracking cookies.</p>
  <h2>Your rights</h2><p>You can ask to see, fix or delete what we have about you. Email info@libotech.ai. If you are not happy with our answer, you can complain to the Information Regulator at inforegulator.org.za.</p></article></Page>;
export const Terms = (b: B) => <Page title="Terms" index {...b}><article class="w read"><h1>Terms</h1><p class="lead">These are the rules for using Mfana's Mechanic, which Lithabo Holdings runs. Date: 28 December 2026.</p>
  <h2>For customers</h2><p>The workshop you choose does the repair, and your agreement is with that workshop. We check who runs a workshop before we list it, but we do not do its work. The prices marked “from” are a guide. The price that counts is the one you approve on your private page.</p><p>Nothing here takes away a right that the law gives you.</p>
  <h2>For workshops</h2><p>Tell the truth about what you do and what it costs. Do not start work before the customer has approved the price. Send a new price for any extra work. Keep customers' details private and use them only for their repair.</p>
  <h2>Reviews</h2><p>Only a customer whose car was collected can write a review. We remove a review only if it is abusive, false or shows private details, never because it is a bad one.</p>
  <h2>Stopping</h2><p>A workshop can leave at any time by writing to us. We can pause a workshop that breaks these rules.</p>
  <h2>Contact</h2><p>Lithabo Holdings, South Africa. Email info@libotech.ai or phone 076 474 6836.</p></article></Page>;
