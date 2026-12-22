# Backlog (feature freeze from 26 October 2026)

Agreed with the owner on 26 October 2026: no new verification rounds or polish packages. Only breakages are fixed (5xx,
broken pages, wrong data). Everything else is written here and not worked on until real users ask for it.

| Item | Why it waits |
|---|---|
| 13 single gminas with two rows: the second row carries a mistyped or foreign tax number (checked 24 Nov 2026 against the Ministry of Finance VAT list; docs/sources/pl_teryt_gminas.csv holds the names) | the merge needs the owner's yes |
| Rheinmetall Electronics (3 rows) and Hensoldt Optronics (2 rows) under different numbers; marked "possibly this company" on the page | the owner's rule: different numbers are never merged without proof |
| Remaining French buyer groups (12) left out of the 27 Oct review: ministry-wide numbers, contradictions | need a person per group |
| BOAMP contract periods 2015-2023 (WP-165, stopped 31 Oct 2026 by the owner's market focus). Census of ~1,600 stored notices: OBJET schema `OBJET/DUREE_DELAI/{DUREE_MOIS,DUREE_JOURS,DATE_DEBUT,DATE_FIN}`, per lot `OBJET/LOTS/LOT/DUREE_MOIS`, framework term `OBJET/ACCORD_CADRE/{DUREE_AN,DUREE_MOIS}` (only when nothing else), renewal `OBJET/CARACTERISTIQUES/RECONDUCTIONS/{OUI,NON,NB_RECONDUCTIONS[_MAX]}`, `LOT/RENOUVELLEMENT_OUI/_NON`; skip `CONDITION_DELAI/VALIDITE_OFFRE/DUREE_*`, `CARACTERISTIQUES/OPTIONS/DUREE_*`, `RECONDUCTIONS/DUREE_MOIS`. ~74% of sampled notices carry a period, awards almost none. 2024+ national forms: `FNSimple/initial/natureMarche/dureeMois`, `MAPA/initial/duree/{nbMois,nbJours,dateDebutPrestation,dateDebutTravaux}` (skip `MAPA/initial/delais/validite`) | demand for ending contracts in the EU not shown yet |
| Backups (checked 14 Nov 2026, closed): the server's infra/.env sets DGATE_BACKUP_KEEP_DAYS_LOCAL=3 (disk: a dump is ~1.2 GB, 9 GB free), so three local dumps is by design; offsite holds every night since 16 Oct except 3 Nov (the SFTP session leak, fixed in 7a24e69); the weekly restore check passed on 8 Nov | nothing to do |

Done since (checked on production 22 December 2026):

- Fire service (PSP) rows: 6 notices moved on 15 November; the report now finds none to move, 15 name no town and stay.
- Namesake gminas (`ops.org_repair --step namesakes`): the report finds no group left.
- The 34 REJECT decisions of merge review 2 and the IDV pair: written on 15 November.
- Detailed visitor statistics: our own counter instead of Umami (WP-169, `python -m dgate.ops.stats`), on in production, described in section 3 of the
  privacy notice.
