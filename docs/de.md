# Universal Powerline Bus (UPB)

Steuern Sie Ihren UPB-Powerline-Bus aus Gladys: Dimmer, Schalter und Szenen (Links) über eine PIM-Schnittstelle.

## Voraussetzungen

- Ein UPB-**PIM**, das über das Netzwerk (TCP) erreichbar ist. Ein serielles oder USB-PIM ist aus dem Container der Integration nicht erreichbar: schalten Sie eine Seriell-zu-Netzwerk-Brücke davor (ser2net, serieller Server...).
- Die mit UPStart vergebenen UPB-IDs Ihrer Geräte und Links.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Universal Powerline Bus (UPB)** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist.

## Konfiguration

- **PIM-Adresse** und **PIM-Port** (2101 bei den meisten Netzwerk-PIMs).
- **UPB-Netzwerk-ID**: die Netzwerk-ID Ihrer Geräte (1-255).
- **Geräte**: eines pro Zeile (oder mit `;` getrennt) im Format `typ:id:name`:
  - `dimmer:12:Wohnzimmer`: ein Dimmer (Ein/Aus und Helligkeit);
  - `switch:13:Gartensteckdose`: ein Ein/Aus-Schalter oder Relais;
  - `link:5:Abend`: ein Link, also eine UPB-Szene.

Speichern Sie und nutzen Sie **PIM-Verbindung testen**. Die Geräte erscheinen im Gladys-Reiter für die Erkennung: fügen Sie sie hinzu. Behalten Sie die IDs: sie identifizieren die Geräte in Gladys, Umbenennen ist daher unproblematisch, aber eine geänderte ID oder Netzwerk-ID erzeugt neue Geräte.

## Verwendung

- Dimmer und Schalter werden aus Gladys gesteuert und jede Minute aktualisiert. Eine Änderung am Wandschalter meldet das Gerät, wenn es in UPStart dafür eingerichtet ist.
- Ein Link erscheint als Schalter: Ein aktiviert die Szene, Aus deaktiviert sie.

## Szenen und Dashboards

- **Auslöser**: _UPB-Link aktiviert_ und _UPB-Link deaktiviert_, ausgelöst, wenn ein Link auf dem Bus gehört wird (Wandschalter, Fernbedienung...). Filter nach Link-ID; Variablen: link, network, name.
- **Aktionen**: _UPB-Link aktivieren_, _UPB-Link deaktivieren_, _UPB-Stufe einstellen_ (Dimmer oder Schalter, Stufe 0-100 %, optionale Überblendzeit).
- **Widget** _UPB-Bus_: PIM-Verbindung, Dimmerstufen und eine Taste pro Link.

## Einschränkungen

Das Paketformat folgt dem Nachrichtenmodus der UPB-PIMs und wurde nicht auf allen Modellen geprüft: melden Sie Probleme. Nur Kanal 1 der Geräte wird unterstützt.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder öffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-universal-powerline-bus-upb/issues).
