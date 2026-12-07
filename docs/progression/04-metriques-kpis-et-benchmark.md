---
Jour: Jeudi 3 Décembre 2026 (2026-12-03)
Heure de la dernière modif: 09:15:00 CET (08:15:00 UTC)
Auteur: niceboy
Module: Métriques Métier, KPIs & Benchmark de Performance
---

# 📊 Module 04 — Métriques Métier, KPIs & Benchmark de Performance

## 1. Description du Module & Enjeux Métier

Le module de métriques et de benchmark fournit aux responsables d'équipes et associés une vue analytique en temps réel sur la rentabilité opérationnelle, le respect des délais et la qualité de production du cabinet.

Dans un contexte fiscal soumis à une forte saisonnalité (période fiscale de clôture des liasses de janvier à mai), ce module permet :
- **L'équilibrage des charges de travail :** Détection précoce des collaborateurs ou des pôles en situation de surchauffe ou de blocage.
- **L'évaluation des temps de cycle :** Analyse du temps écoulé entre la création d'un dossier, sa première revue et son approbation définitive.
- **Le positionnement par rapport au marché (Benchmark) :** Comparaison des indicateurs internes avec les standards d'excellence des cabinets d'audit internationaux (Big 4 et firmes indépendantes de référence).

---

## 2. Architecture Technique & Moteur de Calcul

```
+-------------------------------------------------------------------------+
|                              Source de Données                          |
|             (usePlanitStore.ts - Tâches, Revues, Temps passés)          |
+-------------------------------------------------------------------------+
                                     │
                                     ▼
+-------------------------------------------------------------------------+
|                        lib/benchmark-engine.ts                          |
|  - Calcul de la vélocité moyenne par catégorie de mission               |
|  - Évaluation de l'écart type sur les délais de remise                  |
|  - Algorithme d'alignement avec les référentiels de productivité        |
|  - Calcul de l'indice de maturité organisationnelle                     |
+-------------------------------------------------------------------------+
                                     │
           +-------------------------+-------------------------+
           │                                                   │
           ▼                                                   ▼
+------------------------------------+ +------------------------------------+
|       components/StatsView.tsx     | |    tests/load-performance.test.ts  |
|  - Graphiques de répartition       | |  - Écarts relatifs aux standards   |
|  - Répartition sur les 4 statuts   | |  - Banc de charge 10 000 tâches    |
|  - Suivi des charges par pôle      | |  - Audit latence p95 & mémoire     |
+------------------------------------+ +------------------------------------+
```

### Fichiers Clés du Module :
- `/components/StatsView.tsx` : Tableau de bord analytique interactif avec cartes d'indicateurs de performance clés (KPIs) et visualisations graphiques.
- `/lib/benchmark-engine.ts` : Moteur de calcul statistique modélisant les percentiles de performance, les taux d'effort et les tests de charge volumétriques (1 000 à 50 000 éléments).
- `/tests/load-performance.test.ts` : Suite de tests automatisée Vitest pour l'évaluation de charge en backend et intégration continue CI/CD.

---

## 3. Historique d'Évolution & Avancements Récents

- **Phase 1 :** Création des KPIs de base (nombre de tâches ouvertes, terminées, en retard).
- **Phase 2 :** Implémentation du moteur `benchmark-engine.ts` intégrant des seuils de référence empiriques (délai moyen de revue < 48h, taux de conformité cible > 95%).
- **Phase 3 :** Ajout des filtres transversaux par département permettant d'isoler la performance du pôle Conseil Fiscal de celle du Contentieux Juridique.
- **Phase 4 :** Intégration du bouton d'export de rapport exécutif directement depuis le tableau de bord de statistiques.
- **Phase 5 :** Assainissement de l'UI et confinement des tests de charge au backend :
  - Suppression de l'onglet et du bouton « Tests de charge » de la Sidebar et du Header.
  - Suppression du composant d'interface `BenchmarkModal.tsx`.
  - Confinement de la validation volumétrique au backend et à la suite automatisée Vitest (`tests/load-performance.test.ts`).
- **Phase 6 (17/11/2026) :** Ajout dans `StatsView.tsx` du panneau *Cycle de vie des tâches* exposant la répartition en temps réel des tâches sur les 4 statuts (`Non démarrée`, `En cours`, `En attente`, `Terminée`) via `normalizeTaskStatus`, avec compteurs `tabular-nums` et jauges proportionnelles.

---

## 4. ⚠️ Dettes Techniques & Points d'Attention Identifiés

### DT-STA-01 : Calculs analytiques synchrones sur le thread principal
- **Description :** Dans `StatsView.tsx`, les calculs de répartition et d'agrégation statistique sont effectués directement dans le cycle de rendu du composant React.
- **Cause racine :** Volumétrie initiale modérée rendant l'exécution instantanée sur des jeux de données d'essai (< 500 éléments).
- **Impact :** Possibilité de micro-ralentissement lors du basculement rapide d'onglets si la base de données compte plusieurs milliers d'entrées historiques.
- **Plan de remédiation :** 
  1. Envelopper les calculs dans des hooks `useMemo` rigoureusement typés.
  2. Pour les calculs complexes de percentiles du benchmark, déporter l'exécution dans un Web Worker non bloquant.

### DT-STA-02 : Référentiels de benchmark statiques en dur dans le code
- **Description :** Les cibles de référence (ex: temps de cycle cible de 48 heures, ratio d'effort par liasse fiscale) sont actuellement codées en dur sous forme de constantes dans `lib/benchmark-engine.ts`.
- **Cause racine :** Absence d'un écran de configuration d'administration permettant de modifier les seuils sectoriels selon les spécificités propres à chaque cabinet.
- **Impact :** Nécessité de modifier le code TypeScript et de redéployer l'application pour ajuster les objectifs d'efficacité du cabinet.
- **Plan de remédiation :** Déplacer ces seuils de référence dans la table de configuration système en base PostgreSQL avec interface de gestion dédiée dans `AdminView.tsx`.

### DT-STA-03 : Absence de vues matérialisées SQL pour les analyses historiques
- **Description :** Les requêtes d'agrégation interrogent la table brute des tâches sans passer par des vues matérialisées PostgreSQL ou des tables de fait OLAP.
- **Cause racine :** Architecture hybride avec persistance locale réactive privilégiant la souplesse.
- **Impact :** Montée en charge limitée si le volume de données historiques atteint 50 000 tâches après plusieurs années d'exploitation.
- **Plan de remédiation :** Créer une table de synthèse périodique `kpi_daily_snapshots` alimentée par un trigger de fin de journée.

---

## 5. 🔮 Fonctionnalités à Venir — Section « Performances du Personnel » (`StatsView.tsx`)

> **Statut :** Planifié (cahier fonctionnel validé — prêt pour implémentation ultérieure dans l'onglet **Statistiques**).

Cette nouvelle sous-section de l’onglet **Statistiques** fournira des graphiques et indicateurs de performance sur les collaborateurs, à la fois en **vue globale / par pôle métier** et en **vue individuelle** par membre.

### A. Données déjà disponibles dans le modèle actuel (Phase 1 — Sans saisie supplémentaire)
1. **Production & Complétion (`Task`) :**
   - Volume de tâches assignées, créées et terminées (`assigneeId`, `creatorId`, `completed`).
   - Taux de complétion individuel et par pôle (**Fiscalité**, **Comptabilité**, **Juridique**, **Recherche & Innovation**).
   - Avancement granulaire des sous-tâches (`subtasks`).
2. **Ponctualité & Vélocité (`Task`) :**
   - Respect des échéances : part des tâches clôturées avant `dueDate` / `dueTime` vs en retard.
   - Délai moyen de clôture (`completedAt - createdAt`).
   - Charge active et goulots d'étranglement : tâches `todo`, `in_progress`, `waiting`, et priorités (`urgent`, `high`, `medium`, `low`).
3. **Qualité & Revue Métier (`ReviewDossier`) :**
   - *First Pass Yield* : pourcentage de dossiers validés directement par le superviseur sans passage par `demande_corrections` (`maker` / `checker`).
   - Réactivité de supervision (`approvedAt - submittedAt`), nombre d'itérations (`version`), et respect de `estimatedDeliverableDate`.

### B. Données complémentaires à recueillir (Phase 2 — Optionnel)
- **Temps estimé / Temps réel passé** : saisie légère sur les tâches et dossiers pour mesurer l'écart prévisionnel et la capacité horaire.
- **Historique horodaté des transitions de statut (`ActivityLog`)** : distinguer le temps actif (`in_progress`) du temps d'attente externe (`waiting`).
- **Capacité cible hebdomadaire par rôle** : seuils indicatifs par profil (*Stagiaire*, *Employé*, *Employé et CM*, *Associé*) pour anticiper les surcharges.

### C. Visualisations & Graphiques prévus
- **Sélecteur de portée et de période :** Bascule **Vue Globale / Pôles** vs **Fiche Collaborateur**, avec filtre temporel (`7 jours`, `30 jours`, `Trimestre`).
- **Courbe d'évolution temporelle :** Tâches assignées vs terminées dans le temps.
- **Barres empilées par collaborateur ou par pôle :** Répartition *Terminées à temps*, *En cours*, *En attente*, *En retard*.
- **Jauge / Anneau de ponctualité & qualité :** Respect des délais + taux de validation directe sans correction.
- **Graphique comparatif (Radar / Barres) :** Positionnement individuel par rapport à la moyenne du pôle (ponctualité, rapidité, volume, urgences).

### D. Règles d'accès & Confidentialité (RBAC)
- **Administrateur, Associé, Employé et CM :** Accès complet aux vues globales, comparatifs inter-pôles et fiches individuelles des collaborateurs.
- **Employé & Stagiaire :** Accès strictement limité à leurs propres performances personnelles, comparées uniquement à la moyenne anonymisée de leur pôle (sans exposition des scores nominatifs des autres membres).
