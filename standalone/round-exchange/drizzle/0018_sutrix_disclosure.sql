-- The founders reported $20k MRR in their November 3 launch post.
UPDATE discovery_projects SET mrr = 20000
WHERE domain = 'sutrix.ai' AND metric_date = '2026-11-03' AND mrr = 23000
  AND metric_source = 'https://www.ycombinator.com/launches/WbF-sutrix-helping-healthcare-providers-monetize-clinical-data';

UPDATE discovery_mrr_history SET amount = 20000
WHERE domain = 'sutrix.ai' AND period = '2026-11-03' AND amount = 23000
  AND source = 'https://www.ycombinator.com/launches/WbF-sutrix-helping-healthcare-providers-monetize-clinical-data';
