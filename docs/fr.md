# Universal Powerline Bus (UPB)

Pilotez votre bus courant porteur UPB depuis Gladys : variateurs, interrupteurs et scènes (liens), via une interface PIM.

## Prérequis

- Un **PIM** UPB joignable sur le réseau (TCP). Un PIM série ou USB n'est pas accessible depuis le conteneur de l'intégration : placez-le derrière un pont série-réseau (ser2net, serveur série...).
- Les identifiants UPB de vos appareils et liens, réglés avec UPStart.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Universal Powerline Bus (UPB)** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur.

## Configuration

- **Adresse du PIM** et **port du PIM** (2101 sur la plupart des PIM réseau).
- **Identifiant du réseau UPB** : celui de vos appareils (1-255).
- **Appareils** : un par ligne (ou séparés par `;`), au format `type:id:nom` :
  - `dimmer:12:Salon` : un variateur (marche/arrêt et luminosité) ;
  - `switch:13:Prise jardin` : un interrupteur ou relais ;
  - `link:5:Soirée` : un lien, c'est-à-dire une scène UPB.

Enregistrez, puis utilisez **Tester la connexion au PIM**. Les appareils apparaissent dans l'onglet de découverte de Gladys : ajoutez-les. Gardez les identifiants : ils identifient les appareils dans Gladys, donc renommer est sans risque mais changer l'id ou l'id du réseau crée de nouveaux appareils.

## Utilisation

- Les variateurs et interrupteurs se commandent depuis Gladys et sont rafraîchis chaque minute. Un changement fait à l'interrupteur mural est remonté par l'appareil s'il est configuré pour cela dans UPStart.
- Un lien apparaît comme un interrupteur : allumer active la scène, éteindre la désactive.

## Scènes et tableaux de bord

- **Déclencheurs** : _Lien UPB activé_ et _Lien UPB désactivé_, émis quand un lien est entendu sur le bus (interrupteur mural, télécommande...). Filtre sur l'id du lien ; variables : link, network, name.
- **Actions** : _Activer un lien UPB_, _Désactiver un lien UPB_, _Régler un niveau UPB_ (variateur ou interrupteur, niveau 0-100 %, durée de fondu facultative).
- **Widget** _Bus UPB_ : connexion au PIM, niveaux des variateurs et un bouton par lien.

## Limites

Le format des paquets suit le mode message des PIM UPB et n'a pas été validé sur tous les modèles : signalez tout problème. Seul le canal 1 des appareils est géré.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-universal-powerline-bus-upb/issues).
