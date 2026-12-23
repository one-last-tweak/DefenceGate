-- WP-185: the programme row of the Preparatory Action on Defence Research (EDIDP has one since 0012). Its projects
-- and those of EDIDP are loaded once by `python -m dgate.ops.load_predecessors`. Additive and idempotent.
INSERT INTO programme (code, name, period_start, period_end, legal_basis) VALUES
  ('PADR', 'Preparatory Action on Defence Research', '2017-01-01', '2019-12-31',
   'Regulation (EU, Euratom) No 966/2012, Article 54(2)(b)')
ON CONFLICT (code) DO NOTHING;
