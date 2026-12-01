# Cahier des Charges Architecture & Spécifications — `mfisca-task`

---

| Métadonnée | Valeur |
| :--- | :--- |
| **Nom de l'outil** | **`mfisca-task`** — Plateforme de Gestion de Tâches, Calendrier & Revue Métier |
| **Cabinet / Entité cliente** | La Maison de la Fiscalité |
| **Type de document** | Cahier des Charges Fonctionnel, Technique & Sécurité (État actuel & Trajectoire cible) |
| **Date de rédaction** | 30 Novembre 2026 |
| **Version de référence** | **v3.6** (Plateforme collaborative, Revue *Maker-Checker*, Stockage R2, Temps réel & Web Push) |
| **Périmètre** | Application Web Progressive (PWA), API REST/SSE, Couche de Persistance, Sécurité & Intégrations |

---

## Table des Matières

1. [Fiche d'Identité, Contexte & Objectifs Stratégiques](#1-fiche-didentité-contexte--objectifs-stratégiques)
2. [Périmètre Fonctionnel, Acteurs & Matrice RBAC](#2-périmètre-fonctionnel-acteurs--matrice-rbac)
3. [Spécifications Fonctionnelles Détaillées par Module](#3-spécifications-fonctionnelles-détaillées-par-module)
4. [Expérience Utilisateur (UX), Ergonomie & Charte d'Interface](#4-expérience-utilisateur-ux-ergonomie--charte-dinterface)
5. [Architecture Applicative & Cartographie des Échanges](#5-architecture-applicative--cartographie-des-échanges)
6. [Architecture des Données, Stockage Documentaire & Cycle de Vie](#6-architecture-des-données-stockage-documentaire--cycle-de-vie)
7. [Architecture de Sécurité, Confidentialité & Conformité](#7-architecture-de-sécurité-confidentialité--conformité)
8. [Exigences Non-Fonctionnelles, Performance & SLA](#8-exigences-non-fonctionnelles-performance--sla)
9. [Stratégie de Déploiement, d'Exploitation & de Tests](#9-stratégie-de-déploiement-dexploitation--de-tests)
10. [Analyse d'Écarts & Feuille de Route d'Évolution Architecturale](#10-analyse-décarts--feuille-de-route-dévolution-architecturale)

---

## 1. Fiche d'Identité, Contexte & Objectifs Stratégiques

### 1.1 Contexte Métier
Un cabinet pluridisciplinaire (**Fiscalité**, **Comptabilité**, **Juridique**, **Recherche & Innovation**) est soumis à des échéances légales impératives (liasses fiscales, déclarations CVAE, actes juridiques, clôtures comptables) et à une exigence de traçabilité absolue sur les livrables remis aux clients.

L'outil **`mfisca-task`** (déployé pour le cabinet La Maison de la Fiscalité) répond au besoin de réunir dans un espace unifié et sécurisé :
- La **planification opérationnelle** des tâches individuelles et collectives (vues Liste, Calendrier, Kanban, Statistiques).
- Un **circuit formel de revue métier (*Maker-Checker*)** avec verrouillage préventif, comparaison différentielle multi-formats et piste d'audit immuable.
- La **continuité de travail en mobilité** via une Progressive Web App (PWA) installable et résiliente hors connexion.

### 1.2 Lecture de la Maturité Fonctionnelle
Pour garantir une gouvernance technique transparente, chaque capacité décrite dans ce cahier des charges est classée selon trois niveaux de maturité vérifiés dans le système :

| Marqueur | Signification |
| :--- | :--- |
| **[ACTIF]** | Capacité entièrement implémentée, opérationnelle en standard sans prérequis externe bloquant. |
| **[INFRA-REQ]** | Code applicatif et schéma prêts ; l'activation complète en production requiert le renseignement de clés ou variables d'environnement externes (ex. PostgreSQL/Supabase, Cloudflare R2, VAPID, Azure AD). |
| **[ÉVOLUTION]** | Chantier identifié dans la feuille de route d'architecture cible (V2), non encore basculé en production. |

### 1.3 Objectifs Stratégiques & Indicateurs de Valeur

| Objectif | Mesure / Mécanisme |
| :--- | :--- |
| **Zéro oubli d'échéance** | Rappels configurables, vue Calendrier multi-échelles, bannières de retard, notifications temps réel et Web Push. |
| **Fiabilité des livrables (*Zéro défaut*)** | Circuit *Maker-Checker* imposant une relecture N+1, verrouillage concurrentiel (OCC) et comparaison avant/après des chiffres et textes. |
| **Traçabilité opposable** | Journal d'audit horodaté à la milliseconde avec adresse IP réelle extraite côté serveur et empreinte cryptographique SHA-256 des pièces jointes. |
| **Décloisonnement inter-pôles** | Passerelles structurées permettant de solliciter une pièce ou validation entre Fiscalité, Comptabilité, Juridique et R&I. |
| **Productivité assistée** | Création de tâches en langage naturel, découpage automatique en sous-tâches et planification journalière via Gemini. |

---

## 2. Périmètre Fonctionnel, Acteurs & Matrice RBAC

### 2.1 Typologie des Pôles Métiers
Les pôles standards configurés par défaut dans le cabinet sont :
1. **Fiscalité** (`fiscalite`)
2. **Comptabilité** (`comptabilite`)
3. **Juridique** (`juridique`)
4. **Recherche & Innovation** (`innovation`)
*(Complétés par des catégories opérationnelles personnalisables : Audit, Gestion, etc. via le Gestionnaire de Catégories & Étiquettes.)*

### 2.2 Acteurs & Profils Utilisateurs
Le modèle distingue aujourd'hui deux référentiels complémentaires :
- **Rôles système (Base de données & RBAC)** : `admin`, `manager`, `member`, `guest`.
- **Rôles métier (Circuit de Revue *Maker-Checker*)** : `collaborateur`, `manager`, `associe`, `admin`.
*(L'unification formelle de ces deux énumérations fait l'objet du chantier `DT-ARCH-07` décrit au chapitre 10.)*

### 2.3 Matrice des Autorisations (RBAC)

| Capacité / Ressource | `admin` (Direction / SI) | `manager` (Responsable / Checker) | `member` (Collaborateur / Maker) | `guest` (Invité) |
| :--- | :---: | :---: | :---: | :---: |
| **Consulter les tâches** | Toutes (100 % cabinet) | Créées ou assignées | Créées ou assignées | Créées ou assignées (lecture) |
| **Créer / éditer une tâche** | Toutes | Ses tâches / assignées | Ses tâches / assignées | Non |
| **Compléter / changer statut tâche** | Toutes | Ses tâches / assignées | Ses tâches / assignées | Non |
| **Supprimer une tâche** | Toutes | Uniquement créées par lui | Uniquement créées par lui | Non |
| **Consulter / créer dossier de revue** | Tous | Tous (supervision) | Pôle d'appartenance / Maker / Checker | Lecture restreinte |
| **Prendre en charge / verrouiller / valider N+1** | Oui | Oui (Checker assigné / Manager) | Non (Maker uniquement) | Non |
| **Télécharger une pièce jointe de revue** | Oui | Oui | Maker, Checker ou même pôle | Non |
| **Utiliser l'Assistant IA Gemini** | Oui (20 req/min) | Oui (20 req/min) | Oui (20 req/min) | Authentifié |
| **Accéder à la Console d'Administration** | **Oui (Exclusif)** | Non | Non | Non |
| **Créer / modifier rôle / supprimer membre** | **Oui (Exclusif)** | Non | Non | Non |
| **Réinitialiser mot de passe d'un collaborateur** | **Oui (Exclusif)** | Non | Non | Non |
| **Modifier son propre mot de passe** | Oui (session ouverte) | Oui (session ouverte) | Oui (session ouverte) | Oui (session ouverte) |

---

## 3. Spécifications Fonctionnelles Détaillées par Module

### 3.1 Module Authentification, Sessions & Gestion des Mots de Passe **[ACTIF]**
- **Portail "Espace Confidentiel"** : Aucune donnée métier (tâches, statistiques, revue, administration) n'est accessible sans session authentifiée valide.
- **Inscription & Connexion** : Authentification par e-mail et mot de passe via **Better Auth 1.7** avec indicateur visuel de robustesse en temps réel.
- **Politique de mots de passe** :
  - Longueur minimale stricte de **12 caractères** (maximum 128 caractères).
  - Règles de complexité et détection de mots de passe courants ou trop courts côté client et serveur.
- **Modification autonome du mot de passe** : Accessible à tout utilisateur connecté depuis « **Mon Compte** » (vérification du mot de passe actuel + saisie et confirmation du nouveau mot de passe).
- **Réinitialisation par un Administrateur (utilisateur sans session ouverte)** :
  - Accessible depuis **Administration → Gestion des Utilisateurs**.
  - Deux modes au choix :
    1. **Génération automatique sécurisée** : mot de passe temporaire aléatoire de **16 caractères** généré côté serveur via générateur cryptographique (`node:crypto`), affiché une seule fois à l'administrateur avec bouton de copie et en-tête `Cache-Control: no-store`.
    2. **Saisie manuelle** : mot de passe choisi par l'administrateur et validé contre la politique de sécurité (12 caractères min.).
  - **Révocation immédiate des sessions** : Toutes les sessions actives du collaborateur cible sont automatiquement détruites lors de la réinitialisation.

### 3.2 Module Pilotage des Tâches & Vues Multi-Perspectives **[ACTIF]**
- **Cycle de vie d'une tâche** :
  - Attributs : `title`, `description`, `dueDate` (`YYYY-MM-DD`), `dueTime` (`HH:mm`), `priority` (`low`, `medium`, `high`, `urgent`), `status` (`todo`, `in_progress`, `waiting`, `completed`), `category`, `creatorId`, `assigneeId`, `tags[]`, `subtasks[]`, `recurrence` (`none`, `daily`, `weekdays`, `weekly`, `monthly`, `yearly`), `reminderMinutesBefore`, `snoozedUntil`, `trackedFiles[]`.
  - Mutation optimiste avec capture d'état préalable et **rollback automatique** en cas d'erreur serveur (`400`, `403`, `409`, `5xx`), accompagné d'une bannière « Réessayer ».
- **4 Vues d'Organisation** :
  1. **Vue Liste Intelligente** : Filtres rapides (`Toutes`, `Aujourd'hui`, `À venir`, `En retard`, `Terminées`, `Urgentes`, par statut), recherche temps réel, groupement dynamique (`Échéance`, `Priorité`, `Catégorie`, `Statut`, `Tag`) et tri multi-critères.
  2. **Vue Calendrier Multi-Échelles** : Affichages **Mois**, **Semaine** et **Jour/Agenda** avec panneau détaillé du jour sélectionné.
  3. **Vue Kanban** : Colonnes par état d'avancement (`À faire`, `En cours`, `En attente`, `Terminées`) avec glisser-déposer et sélecteur d'onglets sur mobile.
  4. **Vue Statistiques & KPIs** : Taux de complétion global, répartition par priorité et catégorie, charge de l'équipe et productivité journalière.
- **Gestionnaire Centralisé de Catégories & Étiquettes** : Création, édition, personnalisation de couleurs/icônes et réinitialisation des pôles standards (réservée à l'administrateur).

### 3.3 Module Plateforme Collaborative & Circuit de Revue Métier (*Maker-Checker*) **[ACTIF / INFRA-REQ]**

```text
[Brouillon] ──(Soumission N+1)──▶ [Soumis] ──(Prise en charge + Verrou)──▶ [En Révision]
     ▲                                                                            │
     │                                                                            ▼
     └────(Rejet motivé)──── [Demande de Corrections] ◀──(Décision)── [Amendements & Diff]
                                                                                  │
                                                                           (Approbation)
                                                                                  ▼
                                                                     [Validé & Verrouillé]
                                                                                  │
                                                                            (Clôture)
                                                                                  ▼
                                                                             [Archivé]
```

- **Cycle de vie strict à 7 états** : `brouillon` ➔ `soumis` ➔ `en_revision` ➔ `amendements` ➔ `demande_corrections` (boucle) ou `valide` ➔ `archive`.
- **Attribution dynamique & Verrouillage** :
  - Résolution automatique du superviseur (`checker`) selon le pôle cible (priorité au manager actif du département hors créateur, repli sur administrateur).
  - Verrou préventif (`PreventiveLock`) empêchant les éditions concurrentes pendant une révision, doublé d'un contrôle de concurrence optimiste (**OCC** sur numéro de `version`, renvoyant HTTP `409 Conflict` en cas de dérive).
- **Comparateur Différentiel Multi-Formats (*Diff Studio*)** :
  - **Données chiffrées (`DataDiffViewer`)** : Comparaison avant/après sur montants financiers, ratios fiscaux et seuils légaux (`€`, `k€`, `%`, `jours`).
  - **Textes & Actes (`TextDiffViewer`)** : Mise en surbrillance ligne/mot des ajouts et suppressions sur notes de synthèse, actes juridiques et conclusions fiscales.
  - **Bureautique (`WordDocxDiffViewer`, `SpreadsheetDiffViewer`)** : Extraction et comparaison structurée de fichiers `.docx` (`mammoth`), `.xlsx`/`.csv` (`exceljs`) et `.pdf` (`unpdf`).
- **Gestion documentaire & Versioning (`FileVersionManager`)** :
  - Historique des versions (`v1.0`, `v1.1`...), manifeste des livrables transmis lors de la soumission, calcul systématique d'empreinte **SHA-256** (`sha256:<64 hex>`) côté client et recalcul autoritaire côté serveur.
- **Passerelles Inter-Pôles (`InterDepGatewayViewer`)** : Création et suivi de demandes transverses (`pending`, `in_progress`, `provided`, `blocked`) avec priorité (`normal`, `urgent`, `bloquant`) et date limite.
- **Journal d'Audit Légal (`AuditTrailViewer`)** : Enregistrement immuable des 12 types d'actions critiques (création, soumission, verrouillage, amendements, validation, archivage, requêtes inter-pôles) avec horodatage milliseconde et **adresse IP réelle** capturée côté serveur.
- **Présence en direct** : Suivi temps réel des membres consultant ou éditant un dossier (`viewing`, `editing`, `idle`).

### 3.4 Module Assistant IA Gemini **[ACTIF]**
Exécuté exclusivement côté serveur via `@google/genai` (modèle configuré `gemini-3.7-flash`), soumis à authentification obligatoire et limitation de débit (20 requêtes/minute/utilisateur) :
1. **`parse_task`** : Transformation d'une consigne en langage naturel en tâche structurée JSON (titre, description, date/heure déduites, priorité, pôle métier, rappel, 2 à 4 sous-tâches).
2. **`breakdown_subtasks`** : Découpage d'une tâche existante en 3 à 5 sous-tâches chronologiques et actionnables.
3. **`daily_planner_advice`** : Analyse de la charge du jour retournant un résumé, l'ordre recommandé des identifiants de tâches, des conseils méthodologiques et une citation de concentration.

### 3.5 Module Intégrations Microsoft 365 & Exports **[ACTIF / INFRA-REQ]**
- **Suite Microsoft 365 (`Microsoft365Modal`)** :
  - **Génération native Office sans compte requis [ACTIF]** : Export de tableaux de suivi Excel `.xlsx` (`exceljs`) et de dossiers Word `.docx` (`docx`).
  - **Connecteur Microsoft Graph / Entra ID (`@azure/msal-browser`) [INFRA-REQ]** : Authentification OAuth2 côté client (`User.Read`, `Calendars.ReadWrite`, `Files.ReadWrite`, `Tasks.ReadWrite`), lecture du profil, synchronisation des échéances vers **Outlook Calendar** et dépôt de documents vers **OneDrive**.
- **Centre d'Export & Rapports Exécutifs (`ExportModal`, `ExecutiveReportModal`) [ACTIF]** :
  - Exports **iCalendar (`.ics`)**, sauvegarde/import **JSON** et **CSV**.
  - **Rapport Exécutif consolidé** filtrable par pôle et période (30 jours, mois, trimestre, année) : synthèse des KPIs, matrice des risques, dossiers bloqués et export en **Impression PDF A4 (`@media print`)**, **PDF Serveur généré via `pdf-lib` (`POST /api/reports/pdf`)**, **HTML autonome** ou **Markdown**.

### 3.6 Module Administration du Cabinet **[ACTIF]**
Console réservée au rôle `admin` organisée en 4 onglets métier (sans jargon technique ni références infrastructure visibles côté client) :
1. **Vue d'ensemble** : Indicateurs clés (Membres actifs, Tâches totales, Tâches assignées), répartition par rôle, derniers membres, raccourcis d'invitation et synchronisation manuelle.
2. **Gestion des Utilisateurs** : Recherche, filtres par rôle et département, création de membre, modification de rôle en ligne, mode *Incarner* (prévisualisation sous l'identité d'un membre), **réinitialisation de mot de passe collaborateur**, et suppression avec confirmation.
3. **Droits & Permissions** : Matrice comparative claire des privilèges par profil (`Admin`, `Manager`, `Member`, `Guest`).
4. **Pôles du Cabinet** : Vue consolidée des pôles standards et personnalisés avec volumétrie de dossiers/tâches associés et réinitialisation contrôlée.

### 3.7 Module Rappels, Notifications, Temps Réel & PWA **[ACTIF / INFRA-REQ]**
- **Centre de Notifications & Rappels** : Cloche avec compteur temps réel, bannières d'alerte de retard, modale de rappel active avec report (*snooze*) sans altérer la date d'échéance, et alertes sonores désactivables.
- **PWA & Hors-Ligne [ACTIF]** :
  - Manifeste Web App (`/manifest.webmanifest`), icônes adaptatives/maskable et raccourcis d'accueil (`Nouvelle Tâche`, `Calendrier`).
  - Service Worker (`sw.js`) : stratégie *Network-First* pour les pages HTML et *Stale-While-Revalidate* pour les ressources statiques (API exclues du cache SW), indicateur hors-ligne (« Sauvegarde locale active »), carte d'installation multi-plateforme (iOS Safari, Android, Desktop).
- **Web Push Standards-Based (VAPID) [INFRA-REQ]** : Souscription/désinscription authentifiée, gestionnaire `push` et `notificationclick` dans le Service Worker, file d'envoi durable `notification_deliveries` avec déduplication et backoff exponentiel (nécessite clés VAPID et migration `0003_web_push`).

---

## 4. Expérience Utilisateur (UX), Ergonomie & Charte d'Interface

### 4.1 Principes Directeurs UX
- **Langage métier cabinet** : Libellés rédigés intégralement en français professionnel ; absence totale de termes techniques d'infrastructure dans les écrans destinés au client final.
- **Zéro débordement (*Zero-Overflow*)** : Adaptation fluide de `<360px` (mobile) jusqu'aux écrans larges desktop, avec défilement horizontal maîtrisé sur les tableaux de données et modales portées via `ModalPortal`.
- **Navigation adaptative** :
  - *Desktop* : Barre latérale repliable avec expansion temporaire par intention de survol (délai anti-rebond de 200 ms) et barre supérieure avec horloge temps réel, sélecteur de thème et menu outils.
  - *Mobile* : En-tête allégé et menu flottant tactile (`MobileFloatingGlassMenu`).

### 4.2 Design System & Tokens Bithèmes
L'identité visuelle de **`mfisca-task`** repose sur la charte du cabinet La Maison de la Fiscalité (police **Plus Jakarta Sans** avec rendu `tabular-nums` sur les indicateurs chiffrés) :

| Rôle sémantique | Mode Clair (`:root`) | Mode Sombre (`.dark`) | Usage principal |
| :--- | :---: | :---: | :--- |
| **Toile de fond (`--canvas`)** | `#F4F7FA` | `#061826` | Arrière-plan principal |
| **Surface (`--surface`)** | `#FFFFFF` | `#0B2438` | Cartes, tableaux, modales |
| **Surface élevée (`--surface-elevated`)** | `#EDF2F7` | `#103049` | En-têtes de tableaux, zones survolées |
| **Bordure (`--border`)** | `#D8E2EC` | `rgba(148,184,214,0.18)` | Délimitations structurelles |
| **Texte principal (`--text-primary`)** | `#0B1F30` | `#F1F5F9` | Titres et contenus |
| **Texte secondaire (`--text-secondary`)** | `#486075` | `#9FB3C8` | Métadonnées, sous-titres |
| **Couleur primaire (`--brand-blue`)** | `#004266` | `#3895C9` | Navigation active, bannières, actions principales |
| **Couleur d'accent (`--brand-orange`)** | `#F77F00` | `#F77F00` | Boutons d'action clés, alertes, badges |

### 4.3 États Transitoires & Retours Utilisateur
- **Transition de session** : Rideau d'animation (`AuthTransitionCurtain`) lors de la connexion ou du changement de contexte.
- **Contraste & accessibilité** : Respect du niveau WCAG AA sur les textes et badges ; navigation clavier et attributs `aria-modal`, `aria-label`, `role="dialog"` sur les modales et contrôles interactifs.

---

## 5. Architecture Applicative & Cartographie des Échanges

### 5.1 Vue d'Ensemble du Système

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                CLIENT PWA (Next.js 16 / React 19 / Tailwind v4)            │
│  ┌──────────────┐  ┌──────────────────┐  ┌──────────────┐  ┌────────────┐  │
│  │ Vues Tâches  │  │ Studio Revue     │  │ Console      │  │ Store      │  │
│  │ Liste/Cal/   │  │ Maker-Checker &  │  │ Admin &      │  │ Offline    │  │
│  │ Kanban/Stats │  │ Diff / Audit     │  │ Auth         │  │ IndexedDB  │  │
│  └──────┬───────┘  └────────┬─────────┘  └──────┬───────┘  └─────┬──────┘  │
│         │                   │                   │                │         │
│         └───────────────────┴─────────┬─────────┴────────────────┘         │
│                                       │ HTTPS + Cookies Partitionnés /     │
│  ┌──────────────────────┐             │ Bearer + Service Worker Web Push   │
│  │ MSAL Browser (M365)  │             │                                    │
│  └──────────┬───────────┘             ▼                                    │
└─────────────┼─────────────────────────┼────────────────────────────────────┘
              │ OAuth2 / Graph API      │
              ▼                         ▼
┌──────────────────────┐  ┌──────────────────────────────────────────────────┐
│   Microsoft 365      │  │          COUCHE SERVEUR API (Next.js App Router) │
│ Outlook / OneDrive / │  │ ┌────────────┐ ┌──────────────┐ ┌──────────────┐ │
│ To Do                │  │ │ BetterAuth │ │ Contrôle RBAC│ │ Rate Limiter │ │
└──────────────────────┘  │ │ & Sessions │ │ & Validation │ │ & Sécurité   │ │
                          │ └─────┬──────┘ └──────┬───────┘ └──────┬───────┘ │
                          │       └───────────────┴────────────────┘         │
                          │                       │                          │
                          │ ┌─────────────┬───────┴────────┬───────────────┐ │
                          │ ▼             ▼                ▼               ▼ │
                          │ Tâches/Sync   Revue/Audit      IA Gemini       PDF
                          └───┬─────────────┬──────────────┬─────────────────┘
                              │             │              │
          ┌───────────────────┼─────────────┤              │
          ▼                   ▼             ▼              ▼
┌──────────────────┐ ┌─────────────────┐ ┌───────────┐ ┌────────────────────┐
│   PostgreSQL     │ │  Stockage Objet │ │ Temps Réel│ │   Google Gemini    │
│ (Drizzle ORM +   │ │ S3/Cloudflare R2│ │ SSE +     │ │ (Parsing, Planif,  │
│  RLS & Migrations│ │ & Empreintes    │ │ Supabase  │ │  Sous-tâches)      │
└──────────────────┘ └─────────────────┘ └───────────┘ └────────────────────┘
```

### 5.2 Cartographie Complète des Endpoints API

| Domaine | Endpoint | Méthodes | Protection & Contrôle | Rôle principal |
| :--- | :--- | :---: | :--- | :--- |
| **Auth** | `/api/auth/[...all]` | `GET`, `POST` | Rate Limit (`120 GET` / `15 POST` par min/IP) | Gestion sessions, connexion, inscription, changement mot de passe (Better Auth + Bearer) |
| **Utilisateurs** | `/api/users` | `GET`, `POST`, `PUT`, `DELETE` | Session requise (`GET`) ; rôle `admin` (`POST/PUT/DELETE`) | Lecture annuaire (PG ou fallback local) et administration des membres |
| **Sécurité Mdp** | `/api/users/reset-password` | `POST` | Origine/Bearer + rôle `admin` + `Cache-Control: no-store` | Réinitialisation mot de passe collaborateur (auto 16 car. ou manuel) + révocation sessions |
| **Tâches** | `/api/tasks` | `GET`, `POST`, `PUT`, `DELETE` | Session + filtrage RBAC strict | CRUD des tâches, transitions de notifications et diffusion temps réel |
| **Synchro** | `/api/sync` | `POST` | Session + Rate Limit (60 req/min/user) + RBAC | Synchronisation batch client hors-ligne vers PostgreSQL sans écrasement illicite |
| **Catégories** | `/api/categories` | `GET`, `POST`, `DELETE` | Session + contrôle admin sur reset/suppression globale | Gestion des pôles et catégories partagées |
| **Notifications** | `/api/notifications` | `GET`, `PATCH`, `DELETE` | Session + isolation par `recipientId` | Lecture, marquage comme lu et suppression des notifications utilisateur |
| **Web Push** | `/api/push/public-key`, `/subscribe`, `/unsubscribe` | `GET`, `POST`, `DELETE` | Session + propriété de l'abonnement | Exposition clé publique VAPID et gestion des abonnements Push navigateur |
| **Revue Métier** | `/api/review/dossiers` | `GET`, `POST`, `PATCH`, `DELETE` | Session + RBAC dossier + OCC `version` + IP réelle | Cycle complet *Maker-Checker*, diffs, audit trail et passerelles inter-pôles |
| **Pièces Jointes** | `/api/review/files/extract`, `/upload`, `/file-versions/[versionId]/download` | `POST`, `GET` | Session + RBAC dossier + SHA-256 serveur | Extraction texte PDF/Office, upload R2, téléchargement streamé ou URL signée |
| **Présence** | `/api/review/presence` | `GET`, `POST` | Session | Mise à jour et lecture des statuts de présence active par dossier |
| **Temps Réel** | `/api/events` | `GET`, `POST` | Session + filtrage destinataire + whitelist d'événements | Flux SSE (`heartbeat` 20s) et relais vers hub temps réel |
| **Assistant IA** | `/api/ai/assistant` | `POST` | Session + Rate Limit (20 req/min/user) | `parse_task`, `breakdown_subtasks`, `daily_planner_advice` via Gemini |
| **Rapports** | `/api/reports/pdf` | `POST` | Session + filtrage RBAC | Génération serveur de rapports exécutifs PDF A4 multi-pages (`pdf-lib`) |
| **Diagnostic** | `/api/health`, `/api/db/status` | `GET` | Public (`health`, `no-store`) | Sonde santé PG, mode Auth, IA, R2, Supabase Realtime et métriques runtime |

### 5.3 Bus Temps Réel & Synchronisation Multi-Transport
1. **Transport primaire (SSE)** : Flux `GET /api/events` avec tampon récent filtré selon les droits du lecteur et maintien de connexion par battement toutes les 20 secondes.
2. **Pont distribué optionnel (Supabase Realtime) [INFRA-REQ]** : Publication serveur via HTTP Broadcast sur le canal `mfisca-cabinet-realtime`, souscription client WebSocket (Broadcast, Postgres Changes et Présence) avec **déduplication par identifiant d'événement** (`event.id`).
3. **Isolation des payloads** : Purge systématique des octets base64 (`stripDossierFileBytesForBroadcast`) avant diffusion ; remplacement par l'URL authentifiée de téléchargement.

---

## 6. Architecture des Données, Stockage Documentaire & Cycle de Vie

### 6.1 Modèle Relationnel PostgreSQL (Drizzle ORM)
La base PostgreSQL regroupe **14 tables** versionnées par 5 migrations Drizzle (`0000` à `0004`) :

| Domaine | Table SQL | Rôle & Clés principales |
| :--- | :--- | :--- |
| **Identité & Auth** | `user` | Utilisateurs unifiés (`id`, `email` unique, `role` enum `user_role`, `department`, `pole`, `grade`, `status`) |
| | `session` | Sessions actives (`token` unique, `expires_at`, `ip_address`, `user_agent`, `user_id` FK cascade) |
| | `account` | Identifiants de connexion (`provider_id`, `password` scrypt hashé, jetons OAuth éventuels) |
| | `verification` | Jetons de vérification temporaires |
| **Organisation** | `workspaces`, `workspace_members` | Espaces de travail et appartenance multi-rôles |
| | `categories` | Pôles et catégories (`color`, `bg_light`, `icon_name`, `is_default`) |
| **Tâches & Audit** | `tasks` | Tâches opérationnelles (`due_date`, `priority`, `status`, `tags` JSONB, `subtasks` JSONB, `recurrence`, rappels) |
| | `activity_logs` | Historique des actions sur tâches (`action`, `details`, `user_id`) |
| **Notifications & Push** | `notifications` | Centre de notifications persistant (`recipient_id`, `actor_id`, `type`, `read`, `trigger_time`) |
| | `push_subscriptions` | Abonnements Web Push navigateur (`endpoint` unique, `p256dh`, `auth`, `failure_count`) |
| | `notification_deliveries` | File durable d'envoi (`dedupe_key` unique, `status`, `attempts`, `next_attempt_at`, `payload` JSONB) |
| **Documents de Revue** | `review_files` | Métadonnées des livrables suivis par dossier (`dossier_id`, `file_type`, `current_version`, `tags` JSONB) |
| | `review_file_versions` | Historique des versions (`version_number`, `storage_provider`, `r2_object_key`, `checksum_sha256`, `extracted_text`, `grid_data`) |

> [!WARNING]
> **Point d'attention critique (`DT-ARCH-01`)** : À date, les entités `ReviewDossier` (métadonnées du dossier, diffs et `auditTrail`) résident en mémoire vive serveur (`runtimeDossiers`) et en stockage navigateur client, tandis que les fichiers binaires utilisent déjà Cloudflare R2 + `review_files` / `review_file_versions`. La migration complète des dossiers vers une table SQL `review_dossiers` constitue la **priorité 1** de la feuille de route (Chapitre 10).

### 6.2 Persistance Client, Mode Hors-Ligne & Secours Local
- **Cache client réactif** : `useSyncExternalStore` synchronisé entre `localStorage` et **IndexedDB** (`idb`) pour les tâches, catégories, notifications et préférences UI (vue active, son, thème).
- **Adaptateur de secours Auth (`jsonFileAdapter`)** : Lorsque `DATABASE_URL` n'est pas configuré (environnement hors PostgreSQL), Better Auth bascule vers un stockage JSON local (`data/auth_fallback.json`) supportant la création, la connexion, le changement de mot de passe et la réinitialisation administrateur.

### 6.3 Stockage Objet & Intégrité Documentaire (Cloudflare R2)
- **Adressage normalisé** : Clés hiérarchiques `dossiers/<dossierId>/<fileId>/<versionId>-<fileName>` empêchant toute collision ou traversée de chemin.
- **Intégrité probante** : Empreinte cryptographique **SHA-256** calculée sur les octets bruts côté client et recalculée/vérifiée côté serveur à l'upload et à l'extraction.
- **Délestage transparent** : Repli gracieux vers stockage inline si les clés R2 ne sont pas encore configurées ; basculement automatique vers R2 dès configuration.

---

## 7. Architecture de Sécurité, Confidentialité & Conformité

### 7.1 Contrôles de Sécurité Appliqués (État Actuel)

| Axe | Mesure implémentée | Détail architectural |
| :--- | :--- | :--- |
| **Authentification** | Better Auth + Bearer + Politique stricte | Mots de passe >= 12 car., hachage scrypt natif, secret `BETTER_AUTH_SECRET` obligatoire en production (exception bloquante si absent ou < 16 car.), secret CSPRNG éphémère en dev uniquement |
| **Cookies & CSRF** | Partitionnement + contrôle d'origine | Cookies `HttpOnly; Secure; SameSite=None; Partitioned` sous HTTPS/production/Render ; validation d'origine ou jeton Bearer sur les opérations sensibles d'administration |
| **Autorisation (BOLA/RBAC)** | Vérification systématique côté serveur | Contrôle d'identité via `getAuthenticatedUser(req)` sur toutes les routes protégées ; suppression de tout header de confiance client (`x-user-id` banni) ; cloisonnement strict sur `/api/tasks`, `/api/sync`, `/api/review/*`, `/api/users/*`, `/api/events` |
| **Protection Anti-Abus** | Limitation de débit en mémoire (*Rate Limit*) | Auth POST : 15 req/min/IP+route (`Retry-After`) ; Auth GET : 120 req/min/IP ; IA Gemini : 20 req/min/user ; Sync : 60 req/min/user |
| **En-têtes HTTP** | Politique défensive complète (`next.config.ts`) | `Content-Security-Policy` stricte (`object-src 'none'`, `base-uri 'self'`, `frame-ancestors` restreint aux domaines autorisés), `Strict-Transport-Security` (`max-age=31536000; includeSubDomains`), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` |
| **Chaîne d'Audit & Fichiers** | IP réelle + SHA-256 + `no-store` | Extraction IP serveur (`x-forwarded-for` / `x-real-ip`), empreinte SHA-256 réelle des fichiers, téléchargement filtré RBAC, en-tête `Cache-Control: no-store` sur les réponses sensibles |
| **Chaîne logicielles (SCA)** | Audit automatisé en CI | Exécution de `npm audit --audit-level=high` sur chaque Pull Request et push principal |

### 7.2 Points de Vigilance Sécurité Ouverts
1. **Stockage JSON de secours (`SEC-12`)** : À désactiver ou interdire formellement sur les déploiements de production multi-instances (exiger `DATABASE_URL`).
2. **Politiques RLS PostgreSQL (`DT-ARCH-04`)** : Les tables SQL ont `.enableRLS()` activé mais utilisent actuellement des politiques permissives (`sql`true``) reposant sur le filtrage applicatif TypeScript. L'injection du contexte session SQL renforcera la défense en profondeur.
3. **Limitation de débit distribuée (`SEC-08`)** : Le limiteur actuel est en mémoire par processus Node.js ; un magasin Redis partagé est nécessaire en cas de réplication horizontale multi-conteneurs.

---

## 8. Exigences Non-Fonctionnelles, Performance & SLA

### 8.1 Objectifs de Performance & Volumétrie
- **Temps de chargement initial (FCP / LCP)** : Rendu hybride Next.js App Router + mise en cache statique PWA visant un affichage interactif < 2,0 s sur connexion haut débit et < 500 ms sur ressources en cache Service Worker.
- **Latence API CRUD (Tâches, Catégories, Utilisateurs)** : Cible P95 < 250 ms hors cold start base de données.
- **Latence Assistant IA Gemini** : Dépendante de l'API amont Google Gemini, cible typique 1,5 s à 5,0 s avec retour de chargement explicite.
- **Limites de charge & ressources** :
  - Pagination / filtrage client optimisé sur les listes et calendriers (vérifié par tests de charge `load-performance.test.ts`).
  - Purge des octets lourds dans le bus temps réel pour garantir des messages SSE légers (< 10 Ko par événement).

### 8.2 Engagements de Niveau de Service (SLA), Résilience & Continuité (RTO / RPO)

| Indicateur | Cible Architecture Actuelle | Cible Architecture V2 (Après migration SQL complète) |
| :--- | :--- | :--- |
| **Disponibilité applicative visée** | 99,5 % (hors fenêtres de maintenance) | 99,9 % (déploiement multi-instances stateless + Supabase Realtime) |
| **RTO (Durée max d'interruption admissible)** | < 30 minutes (redémarrage conteneur / plateforme) | < 10 minutes (bascule automatique & healthcheck `/api/health`) |
| **RPO (Perte de données max admissible)** | Tâches/Users PG : < 24h (snapshots DB) ; **Dossiers de revue : risque de perte au redémarrage serveur si non sauvegardés** | **< 5 minutes / quasi-nul** sur l'ensemble des entités (Tâches + Dossiers + Fichiers R2 + Journal d'audit en PostgreSQL) |
| **Résilience Hors-Ligne (PWA)** | Consultation et modification locale en continu avec cache IndexedDB ; resynchronisation au retour réseau | Idem + contrôle de concurrence optimiste (OCC `version`) sur les tâches (`DT-ARCH-09`) |

---

## 9. Stratégie de Déploiement, d'Exploitation & de Tests

### 9.1 Configuration d'Environnement & Déploiement
- **Runtime cible** : Node.js 22+, Next.js 16 en mode `output: 'standalone'`, port HTTP `3000`.
- **Variables d'environnement structurantes** :
  - *Cœur & Sécurité* : `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `APP_URL`.
  - *IA* : `GEMINI_API_KEY` (strictement côté serveur).
  - *Stockage Objet (optionnel)* : `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT`.
  - *Temps Réel distribué (optionnel)* : `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`.
  - *Web Push (optionnel)* : `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `WEB_PUSH_VAPID_PRIVATE_KEY`, `WEB_PUSH_VAPID_SUBJECT`.
  - *Microsoft 365 (optionnel)* : `NEXT_PUBLIC_AZURE_CLIENT_ID`, `NEXT_PUBLIC_AZURE_TENANT_ID`.

### 9.2 Observabilité & Surveillance d'État
- Endpoint `GET /api/health` (non mis en cache, `Cache-Control: no-store`) :
  - Effectue un ping SQL réel (`SELECT 1`) avec mesure de latence en millisecondes et version PostgreSQL.
  - Retourne `200` (`healthy` ou `degraded`) ou `503` (`unhealthy`) en production si PostgreSQL est configuré mais injoignable.
  - Expose l'état de configuration des moteurs Auth, Gemini, Temps Réel (nombre d'abonnés SSE et présences actives), Cloudflare R2 et persistance des dossiers de revue.

### 9.3 Stratégie de Qualité & Assurance Logicielle (CI/CD)
- **Pipeline GitHub Actions (`test.yml`)** exécuté sur push et Pull Request :
  1. `npm run lint` (ESLint) : validation syntaxique, imports et règles Next.js/React.
  2. `npm test` (Vitest) : **33 suites de tests** unitaires et d'intégration couvrant RBAC, cycle de vie Auth, politique de mots de passe, circuit *Maker-Checker*, verrouillage concurrentiel, diffs Office/PDF, iCal, rapports, SSE/Supabase Realtime, Cloudflare R2, Web Push, PWA et performance sous charge.
  3. `npm audit --audit-level=high` : contrôle de vulnérabilités des dépendances.
  4. `npm run build` : compilation complète de production Next.js avec vérification TypeScript stricte (`ignoreBuildErrors: false`).
- **Workflow de migrations SQL (`drizzle-migrations.yml`)** : Validation et application des migrations Drizzle (`/drizzle/*.sql`).

---

## 10. Analyse d'Écarts & Feuille de Route d'Évolution Architecturale

Pour faire évoluer la plateforme vers une conformité industrielle totale et un SLA de production multi-instances, quatre chantiers prioritaires sont planifiés :

### Priorité 1 — Persistance & Intégrité des Dossiers de Revue
- **Références** : `DT-ARCH-01`, `DT-ARCH-15`, `SEC-12`
- **Objectif** : Créer la table PostgreSQL `review_dossiers` et basculer intégralement les dossiers, diffs et journaux d'audit hors de la mémoire vive Node.js ; activer Cloudflare R2 en production et interdire le repli JSON `auth_fallback.json` lorsque l'environnement est déclaré en production.

### Priorité 2 — Moteur de Rappels & Notifications Durables Multi-Canaux
- **Références** : `DT-ARCH-02`, `DT-ARCH-14`, `DT-ARCH-20`, `DT-ARCH-21`, `DT-ARCH-22`, `DT-ARCH-23`, `DT-ARCH-24`
- **Objectif** :
  - Déplacer l'évaluation des rappels d'échéances vers un **cron/worker serveur idempotent** (indépendant de l'ouverture d'un onglet navigateur).
  - Unifier toutes les notifications (assignations, rappels, actions admin) avec PostgreSQL comme source de vérité unique et exploiter pleinement la file `notification_deliveries`.
  - Activer le transport **Web Push VAPID** (migration `0003_web_push`) et adjoindre un **provider e-mail transactionnel** avec préférences utilisateur, heures de silence et gestion explicite des **fuseaux horaires IANA + heure d'été/hiver (DST)**.

### Priorité 3 — Durcissement SQL, Scalabilité & Cohérence des Rôles
- **Références** : `DT-ARCH-03`, `DT-ARCH-04`, `DT-ARCH-06`, `DT-ARCH-07`, `DT-ARCH-09`, `SEC-08`
- **Objectif** :
  - Supprimer `ensureDatabaseTables()` au runtime des routes API au profit exclusif de `drizzle-kit migrate` lors du déploiement.
  - Aligner l'énumération des rôles système (`admin`, `manager`, `member`, `guest`) et des rôles workflow (*Maker-Checker* : `collaborateur`, `manager`, `associe`, `admin`) via un champ hiérarchique dédié.
  - Durcir les politiques **RLS PostgreSQL** par contexte utilisateur, généraliser l'**OCC (`version`)** sur la table `tasks` pour la résolution de conflits hors-ligne, et externaliser le **Rate Limiting** vers Redis en architecture multi-instances.

### Priorité 4 — Tests de Bout en Bout (E2E) & Intégrations Calendrier
- **Références** : `DT-ARCH-12`, Évolutions produit
- **Objectif** :
  - Mettre en place une suite **Playwright** automatisant les 5 parcours critiques (authentification multi-rôles, CRUD tâches + rollback, cycle *Maker-Checker* complet, administration/réinitialisation mot de passe, fonctionnement PWA hors-ligne).
  - Étendre l'interopérabilité agenda via synchronisation bidirectionnelle Google Calendar / Outlook selon les besoins du cabinet.
