# Universal Powerline Bus (UPB)

Control your UPB powerline bus from Gladys: dimmers, switches and scenes (links), through a PIM interface.

## Requirements

- A UPB **PIM** reachable over the network (TCP). A serial or USB PIM cannot be reached from the integration container: put it behind a serial-to-network bridge (ser2net, a serial server...).
- The UPB ids of your devices and links, set with UPStart.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Universal Powerline Bus (UPB)** and click **Install**.
3. Wait for the container to start.

## Configuration

- **PIM address** and **PIM port** (2101 on most network PIMs).
- **UPB network id**: the network id of your devices (1-255).
- **Devices**: one per line (or separated by `;`), as `type:id:name`:
  - `dimmer:12:Living room`: a dimmer (on/off and brightness);
  - `switch:13:Garden plug`: an on/off switch or relay;
  - `link:5:Evening scene`: a link, i.e. a UPB scene.

Save, then use **Test the PIM connection**. The devices appear in the Gladys discovery tab: add them. Keep the ids: they identify the devices in Gladys, so renaming is free but changing the id or the network id creates new devices.

## Usage

- Dimmers and switches are controlled from Gladys and refreshed every minute. A change made at a wall switch is reported by the device when it is set up to do so in UPStart.
- A link shows as a switch: on activates the scene, off deactivates it.

## Scenes and dashboards

- **Triggers**: _UPB link activated_ and _UPB link deactivated_, fired when a link is heard on the bus (a wall switch, a remote...). Filter on the link id; variables: link, network, name.
- **Actions**: _Activate a UPB link_, _Deactivate a UPB link_, _Set a UPB level_ (dimmer or switch, level 0-100 %, optional fade time).
- **Widget** _UPB bus_: PIM connection, dimmer levels and one button per link.

## Limits

The packet format follows the UPB PIM message mode and has not been validated on every PIM model: report any issue. Only channel 1 of the devices is handled.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-universal-powerline-bus-upb/issues).
