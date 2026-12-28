-- Made-up workshops for looking at the site before real ones join. Every page marks them as examples.
INSERT INTO workshop (slug, name, about, example, state, town, province, address, phone, email, legal_name, colour, week, sat, agreed_version) VALUES
('example-kasi-brakes', 'Kasi Brake & Clutch', 'Brakes, clutches and gearboxes, and nothing else. We show you the worn part before we fit the new one.', true, 'open', 'Umlazi', 'KwaZulu-Natal', 'Example address', '000 000 0001', 'example@example.com', 'Example', 'yellow', '07:30-17:00', '08:00-13:00', '2026-12-28'),
('example-vuka-auto', 'Vuka Auto Electric', 'Batteries, alternators, starters and warning lights. We test first, so you do not pay for a part you did not need.', true, 'open', 'Soweto', 'Gauteng', 'Example address', '000 000 0002', 'example@example.com', 'Example', 'red', '08:00-17:00', '08:00-14:00', '2026-12-28'),
('example-south-coast', 'South Coast Motors', 'Full services and general repairs for most makes. We are close to the N2.', true, 'open', 'Amanzimtoti', 'KwaZulu-Natal', 'Example address', '000 000 0003', 'example@example.com', 'Example', 'green', '08:00-16:30', '', '2026-12-28'),
('example-table-bay', 'Table Bay Panel Shop', 'Dents, scratches and full resprays. Send photos on WhatsApp for a first idea of the price.', true, 'open', 'Bellville', 'Western Cape', 'Example address', '000 000 0004', 'example@example.com', 'Example', 'white', '08:00-17:00', '', '2026-12-28'),
('example-sis-thandi', 'Sis Thandi''s Garage', 'We service family cars, taxis and bakkies, and come to you when the car will not start.', true, 'open', 'Mthatha', 'Eastern Cape', 'Example address', '000 000 0005', 'example@example.com', 'Example', 'black', '07:00-17:30', '07:00-15:00', '2026-12-28');
INSERT INTO service (workshop_id, kind, from_cents) SELECT w.id, v.k, v.c FROM workshop w JOIN (VALUES
('example-kasi-brakes','Brakes',85000),('example-kasi-brakes','Clutch and gearbox',320000),
('example-vuka-auto','Battery and electrical',35000),('example-vuka-auto','Engine and warning lights',45000),('example-vuka-auto','Air conditioning',65000),
('example-south-coast','Service and oil change',140000),('example-south-coast','Brakes',95000),('example-south-coast','Suspension and steering',70000),('example-south-coast','Roadworthy repairs',NULL),
('example-table-bay','Panel beating and paint',180000),
('example-sis-thandi','Service and oil change',115000),('example-sis-thandi','Brakes',78000),('example-sis-thandi','Battery and electrical',30000),('example-sis-thandi','Breakdown call-out',60000)
) v(s,k,c) ON v.s = w.slug;
