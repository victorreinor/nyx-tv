# 📲 Install Nyx on your Samsung TV, LG TV or Fire TV Stick

<sub>English · [Português](INSTALAR.md)</sub>

On an LG TV? Jump to the [LG TV section](#-lg-tv-webos). On a Fire TV Stick? Jump to the [Fire TV Stick section](#-fire-tv-stick). The start of this page is for Samsung TVs.

Nyx is not in the Samsung store. You install it **once** with **[Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung)**,
a free community app that sends Nyx to the TV over Wi‑Fi. It runs on your phone (Android) or computer
(Windows, macOS, Linux). No Tizen Studio. After that, Nyx opens on the TV like any other app, without the phone.

**You need:**

- A Samsung TV from **2021 or newer** (Tizen 6.0+).
- The phone or computer on the **same Wi‑Fi** as the TV (not a guest network).
- On TVs from 2023 on (Tizen 7+), a free **Samsung account**.

## 1. Get Apps2Samsung

- **Android:** download the file ending in `-android.apk` from the [latest release](https://github.com/Apps2Samsung/Apps2Samsung/releases/latest) and install it.
  If you use Obtainium or F‑Droid, you can add it there and it updates by itself (see [their README](https://github.com/Apps2Samsung/Apps2Samsung#-get-the-android-app-auto-updating)).
- **Computer:** download the version for your system from the [same page](https://github.com/Apps2Samsung/Apps2Samsung/releases/latest).

Open the app and note the phone's or computer's **IP**. It shows in the settings as *Local IP* and looks like `192.168.0.20`.

## 2. Turn on Developer Mode on the TV

1. Press **Home** on the remote and open **Apps**.
2. Type `1` `2` `3` `4` `5` on the remote. No number buttons? Press **123** and type it on the screen.
3. Turn **Developer mode** on and enter the IP from step 1 in **Host PC IP**.
4. Restart the TV.

Developer Mode only accepts installs from that IP.

## 3. Install Nyx

1. In Apps2Samsung, pick your TV. It searches the Wi‑Fi by itself; if it doesn't find it, type the TV's IP.
2. Find **Nyx** in the catalog, under **IPTV & Live TV**, and tap **Install**.
   If Nyx is not in the catalog yet, download [`nyx.wgt`](https://github.com/victorreinor/nyx-tv/releases/latest/download/nyx.wgt)
   and pick it as a **custom `.wgt`**.
3. If it asks, sign in to your Samsung account. First time only: Samsung issues the certificate that makes the TV accept the app.

Done: Nyx opens on the TV. Add your playlist (Xtream Codes or M3U) and start watching.

## Updating

Nyx updates itself over the internet: it downloads the new version in the background and uses it the next time it opens.
*Settings › About* shows the version, the update status and a **Check now** button.
If a new version fails to open, Nyx goes back to the previous one on its own.

You only need the installer in two cases: your Nyx is version 1.3 or older (before self-updating existed),
or *Settings › About* says the new version must be installed from your phone or computer (this happens when something in the package changes, such as permissions).

Apps2Samsung lists the apps installed on the TV and shows when a new Nyx version is out. Update from there.
If you installed from a custom `.wgt`, download `nyx.wgt` again from the same link and install it the same way.

Your playlists, favorites and progress stay, **as long as you update with the same installer you used the first time**.
Each installer signs Nyx with a different key, and the TV refuses the switch.

## Troubleshooting

| Problem | Fix |
|---|---|
| Apps2Samsung doesn't find the TV | Check that both are on the same Wi‑Fi, Developer Mode is on with the right IP, and the TV was restarted. Still nothing? Unplug the TV for 15 seconds and plug it back in. |
| The IP shows reversed on the TV (`20.0.168.192`) | The TV is set to a right‑to‑left language. Type the IP backwards. |
| *Author certificate not match* | Nyx was already installed by another installer or computer. Uninstall it on the TV (hold **OK** on the Nyx icon → **Delete**) and install again. This erases saved playlists. |

## Another option: TV Installer (Android)

[TV Installer](https://github.com/sunic007/tvinstaller) does the same, Android 7+ only. Turn on Developer Mode with the phone's IP,
add your own `.wgt` by link and paste:

```
https://github.com/victorreinor/nyx-tv/releases/latest/download/nyx.wgt
```

## 📺 LG TV (webOS)

Works on LG TVs with **webOS 5 (2020) or newer**. Tested on an LG running webOS 25. LG has no store for outside apps, so Nyx goes in through the TV's own **Developer Mode**, from a computer on the same Wi‑Fi. It takes about 15 minutes, once.

**You need:**

- An LG TV with webOS 5 or newer.
- A computer (Windows, macOS or Linux) with [Node.js](https://nodejs.org) installed, on the **same Wi‑Fi** as the TV (main network, not the guest one).
- A free LG developer account (just email and password).

### 1. Turn on Developer Mode on the TV

1. Create the free account at [webostv.developer.lge.com](https://webostv.developer.lge.com) and confirm the email.
2. On the TV, open the **LG Content Store**, search for **Developer Mode** and install it.
3. Open the app, sign in and turn on **Dev Mode Status** and **Key Server**. The TV restarts.
4. Open Developer Mode again and note the TV's **IP** (*IP Address*) and the **Passphrase**.

### 2. Register the TV on the computer

In a terminal, replace `TV_IP` with the IP you noted:

```
npx --yes --package=@webos-tools/cli -- ares-setup-device --add lg --info "{'host':'TV_IP','port':'9922','username':'prisoner'}"
npx --package=@webos-tools/cli -- ares-novacom --device lg --getkey
```

The second command asks for the **passphrase**. Then save the passphrase in the registration (replace `PASSPHRASE`) and check it:

```
npx --package=@webos-tools/cli -- ares-setup-device --modify lg --info "{'host':'TV_IP','port':'9922','username':'prisoner','privateKey':'lg_webos','passphrase':'PASSPHRASE'}"
npx --package=@webos-tools/cli -- ares-device -i --device lg
```

If the last command prints the TV's model, it is connected.

### 3. Install Nyx on the LG

Download [`nyx.ipk`](https://github.com/victorreinor/nyx-tv/releases/latest/download/nyx.ipk) and, in the folder where it landed:

```
npx --package=@webos-tools/cli -- ares-install --device lg nyx.ipk
npx --package=@webos-tools/cli -- ares-launch --device lg app.nyx.tv
```

Done: Nyx opens on the TV and stays in the app list. Add your playlist (Xtream Codes or M3U) and you can watch.
If you prefer windows to commands, [webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop), a community project, installs the same `.ipk` through Developer Mode.

### Keeping it running

Nyx updates itself over the internet, like on Samsung: it downloads the new version in the background and uses it the next time you open it.
Only reinstall (step 3 again) if *Settings › About* asks for it. Playlists, favorites and progress stay.

Developer Mode **expires**. Open the **Developer Mode** app now and then and select **Extend Session Time**. If it runs out, Nyx disappears from the TV: turn the mode on again and repeat step 3.

### LG troubleshooting

| Problem | What to do |
|---|---|
| The computer cannot reach the TV (`No route to host`, `Failed to get ssh private key`) | Check the IP and that **Key Server** is on. Computer and TV must be on the **same Wi‑Fi network** (if the router has a separate 5G network, use the same name on both) and the router's *AP Isolation / Client Isolation* option must be off. |
| On macOS the terminal reaches nothing on the local network | *System Settings* → *Privacy & Security* → *Local Network* and turn on your terminal app. Quit and reopen the terminal. |
| *All configured authentication methods failed* | The passphrase is not saved yet: run the `--modify` command from step 2. |
| Nyx vanished from the TV | Developer Mode expired. Turn it on again in the Developer Mode app and repeat step 3. |

### Good to know (LG)

- On the **Magic Remote**, the arrows, OK, the pointer and the wheel work. If the pointer gets in the way, press an arrow and it hides.
- The **color keys** open the same actions as on Samsung. Remotes without colors have a **123** button that shows the colors on screen.
- Not on LG yet: choosing the video's audio track and subtitles, and the rows on the Nyx icon.

## 🔥 Fire TV Stick

Works on Fire OS (Android based). Tested on a Fire TV Stick Lite with Fire OS 7. Sticks running Amazon's Vega OS do not run APKs.

### Install

1. From the home screen, search for and install the **Downloader** app (orange icon).
2. Open *Settings* → *My Fire TV* → *Developer options* → *Install unknown apps* and turn **Downloader** on.
   No *Developer options*? In *My Fire TV* → *About*, click the device name 7 times.
3. Open Downloader, type the address below, download and tap **Install**:

   ```
   https://github.com/victorreinor/nyx-tv/releases/download/fire-v1.13.0/nyx.apk
   ```
4. Open Nyx and add your playlist (Xtream Codes or M3U).

### Update

From 1.13.0 on, Nyx updates itself over the internet, like on Samsung TVs. Only when *Settings › About* asks for a new APK
(a change in the Android part), or if you have 1.12.0: download the APK from [releases](https://github.com/victorreinor/nyx-tv/releases)
(the ones starting with `fire-`) with Downloader and install it over the old one. Playlists, favorites and history stay.

### Good to know

- The icon shows as a square with grey bars: that is how Fire TV draws apps installed outside its store.
- Fire TV does not let such apps add "continue watching" rows to its home screen. Nyx shows that on its own Home.
- The **☰** button on the remote replaces the color keys.

---

<sub>Apps2Samsung, TV Installer and webOS Dev Manager are independent community projects, not made by Nyx, Samsung or LG.
Nyx is a player: it does not provide, host or sell any content.</sub>
