# KS Client 1.1.0 – Windows x64 telepítő

A KS Client 1.1.0 az 1.0.80 ellenőrzött futtatókörnyezetére és az 1.0.82 Inno telepítőjére épül. A főprogram KS-Client.exe, a kiadó KS Client. Az 1.0.81-es Go telepítő és eltávolító kódja nem része a csomagnak.

## Ha csak telepítenél

1. A végfelhasználónak az egyetlen **KS-Client-1.1.0-Setup.exe** kell. A fordítócsomag fejlesztőknek való. A fájl ellenőrzését lásd alább.
2. Ha a jelenlegi **KSClientTwoEngine** telepítést frissíted, válaszd a **Csak nekem** módot. Ezzel elérhető a régi bejegyzés és annak korábbi mappája, rendszergazdai jogosultság nélkül. Új, gépszintű telepítéshez válaszd a **Minden felhasználónak** módot, ekkor az alapértelmezett hely `C:\Program Files\KS Client`. A saját telepítés alaphelye `%LOCALAPPDATA%\Programs\KS Client`.
3. Ellenőrizd az üdvözlő oldalon megjelenő verziókat. Olvasd el a licencet. A **Telepítési hely** oldalon a javasolt könyvtárat hagyd meg, ha helyben frissítesz. A mappa módosítható. Másik mappa választásakor a régi mappa tartalma a helyén marad. Tiszta költöztetéshez előbb távolítsd el a régi példányt az adatok megtartásával.
4. Válaszd ki az ikonokat és az opcionális automatikus indítást. Az asztali ikont és a tálcára rögzítést egymástól függetlenül jelölheted be. Új telepítéskor alapból csak a Start menü van kiválasztva. A tálcára rögzítést a Windowsban kell megerősíteni. Ha a rendszer közvetlenül nem tud rögzítést kérni, a telepítő megmutatja a kézi lépéseket és kérésre kijelöli az indítót a Fájlkezelőben. Csendes telepítéskor ez a lépés kimarad. A telepítési összesítő után a szükséges bezárást engedélyezheted. Ne indítsd újra közben a játékot. A befejező oldalon választható az indítás, függő Windows-újraindítás esetén előbb indítsd újra a gépet.
5. A személyes beállítások, profilok és naplók a `%LOCALAPPDATA%\KSClient` könyvtárban maradnak. A kliens az első indításkor saját licencelfogadást is kérhet. A programkönyvtárnak a játékhoz nem kell általános írási jogot adni.

## Mappák és bemenet

```text
KS-Client-Inno/
  launcher/                  Go indító és a frissítő tesztjei
  ksui/                      licenc és indítói ablakok
  tools/                     Windows erőforrás-generátor
  resources/                 eredeti ks-logo.png és ks-logo.ico
  inno/
    KS-Client.iss            teljes, kommentelt Inno Setup szkript
    Build.ps1                fordítás és PE/kiadási hash ellenőrzés
    prepare.py               új payload létrehozása a forrásfában
    assets/ks.ico            telepítő és eltávolító ikon
    assets/panel.png         nagy sötét/narancs KS oldalkép
    assets/small.png         fejléc logó
    payload/
      KS-Client.exe          Windows x64 indító
      LICENSE                az angol licencoldal forrása
      LICENSE.MIT            korábbi jogosultságok
      THIRD_PARTY_NOTICES.md külső összetevők
      install-size.txt       fordítási segédadat, nem kerül a célra
      runtime/Electron/      KSClientGame.exe, a játék és a teljes runtime
      tools/                 az eredeti mérőeszközök
    output/                  kész EXE és .sha256
    qa/                      elkülönített tesztkiadás és helyi naplók
```

A KS Client az Electron futtatókörnyezetet csomagolja. A Go indító és a statikus /MT beállítással készült GPU-segédprogram is bent van. A csomag kilenc PE fájljának közvetlen importjaiban nem találtam külső VC++ Redistributable-, WebView2- vagy .NET-függést. Emiatt nincs külön futtatókörnyezet-letöltés. A mérési szkriptek futtatása opcionális. A játékhoz nincsenek külön kiválasztható komponensek. A telepítő nem telepít reklámot, böngészőbővítményt vagy külső ajánlatot.

## Fordítás a kész payloadból

1. A [gyártó letöltési oldaláról](https://jrsoftware.org/inno-setup/downloads) válaszd az **Inno Setup 7.1.1 x64** változatot. A letöltött fordító telepítőjén ellenőrizd a **Pyrsys B.V.** digitális aláírást. Ezen a gépen a felhasználói telepítés már megtörtént.
2. A fejlesztői ZIP-et teljesen bontsd ki. Az ISS, az assets és a payload maradjon egymás mellett. A mellékelt payloadhoz nem kell Go vagy Python a Setup újrafordításához.
3. Nyisd meg az Inno Setup Compilerben a **KS-Client.iss** fájlt. Válaszd a **Build → Compile** parancsot vagy nyomj **Ctrl+F9**-et. A célmappa az ISS melletti **output**. A fordító x64-es kiadása mellett a [SetupArchitecture=x64](https://jrsoftware.org/inno-setup/documentation/topic_32vs64bitinstalls.htm) is szükséges, ezt a szkript már tartalmazza.
4. Parancssorban az inno könyvtárból ugyanez elvégezhető a következő két módszer egyikével. Az első a fordítás után ellenőrzi az x64 PE32+ GUI fejlécet és a verziót, majd létrehozza az ellenőrzőösszeget. A második közvetlenül indítja a fordítót.

```powershell
.\Build.ps1
# vagy
& "$env:LOCALAPPDATA\Programs\Inno Setup 7\ISCC.exe" .\KS-Client.iss
```

5. Ellenőrzéshez futtasd a `.\Build.ps1 -VerifyOnly` parancsot. Meglévő hash mellett eltéréskor megáll. Első futtatáskor helyi hash-t készít, ez önmagában nem igazolja az eredetet. Az eltérő fordítási időpont, az Inno által generált adatok és az aláírás megváltoztathatják a hash-t.
6. Elkülönített tesztkiadás a `.\Build.ps1 -QA` paranccsal készül. A **qa\KS-Test.exe** más GUID-ot, régi tesztkulcsokat és más ikonokat használ. A kliens maga azonos, így önálló játékpróbához külön Windows-fiókot vagy virtuális gépet használj, hogy a valódi profilod teljesen külön maradjon.

A felület az Inno [modern dark](https://jrsoftware.org/inno-setup/documentation/topic_setup_wizardstyle.htm) varázslója, az eredeti KS-logóval. A Windows UAC, SmartScreen, natív fájlablakok és egyes vezérlők színét a rendszer szabályozza. Ezekre nincs teljes témavezérlés.

## Új verzió az 1.0.80-as kódbázisról

A verzió egyetlen forrása az ISS elején a `#define AppVersion "1.1.0"`. A GUID nem változik. A már lefordított alkalmazást a fordító nem tudja átverziózni. Eltérő indítóverzióval a fordítás ezért megáll.

1. Az inno könyvtárban módosítsd az AppVersion számát. Az előző payload mappát tedd félre egy új néven. A generátor meglévő payloadot nem ír felül.
2. Go, Python 3.12 és a ci/windows-build-requirements.txt szerinti Pillow szükséges. A prepare.py a hitelesített 1.0.80 Portable ZIP fájllistája alapján frissíti az Electron alkalmazást a helyi forrásból, majd újrafordítja és teszteli a Go indítót. A régi Go telepítő és eltávolító kimarad. A projekt gyökerében az angol RELEASE_110_EN.md pontjai egyezzenek az overlay.js releaseHistory első bejegyzésének angol listájával. Új kiadásnál frissítsd a fájlnevet és a magyar bejegyzést is. A GitHub kiadási szövege angol.

```powershell
python .\prepare.py 'C:\build\KS-Client-beta-1.0.80-Portable.zip'
.\Build.ps1
```

3. Ha a játék kódját is továbbfejleszted, már a friss alkalmazás saját kiadási fájljait használd a payloadban. A rögzített 1.0.80-as ZIP-ből történő újracsomagolás csak ehhez az alaphoz való. Egyedi bemenetnél az install-size.txt tartalma a 32 MiB ráhagyással felfelé kerekített helyigény MiB-ban, ASCII számként. A licensek, az Electron és a verziózott fő EXE kötelezők.

## Frissítés és adatmegőrzés

- A fix AppId `{01CD22B7-7A87-402A-84E4-568D1BAA0DDB}`. Az Inno a Microsoft Windows CurrentVersion/Uninstall ágban az ehhez tartozó _is1 kulcsot kezeli. A régi felhasználói **KSClientTwoEngine** és **KSClient** bejegyzésekből a szkript a nevet, kiadót, telepítési helyet és verziót olvassa. Csak sikeres telepítés után vonja vissza a felismert régi bejegyzést. Az önálló régi 1.0.31 v2/v3 kiadásokat és más felhasználók profiljait nem törli.
- A saját és gépszintű telepítés közötti ütközésnél a telepítő megáll, ha a másik mód regisztrációja látható. Másik rendszergazda bejelentkezési adataival indított UAC esetén annak HKCU ága látszik. A régi per-user példányt a tulajdonos fiókjával frissítsd. Nincs gépszintű keresés idegen profilokban.
- Az azonos verzió javítására, illetve a régebbi verzió telepítésére interaktív jóváhagyás kell. Az Inno [Restart Manager](https://jrsoftware.org/inno-setup/documentation/topic_setup_closeapplications.htm) kezeli a zárolásokat. Az Electron főablak a pontos EXE útvonal egyezésekor előbb normál WM_CLOSE üzenetet kap. Nincs kényszerített folyamatleállítás. Fix helyi lemezen, emelt telepítéskor az Inno restartreplace mechanizmusa is rendelkezésre áll. Egyéb esetben zárd be a fájlokat használó alkalmazásokat és próbáld újra.
- A Windows [RedirectionGuard](https://jrsoftware.org/inno-setup/documentation/topic_setup_redirectionguard.htm) aktív marad. Normál felhasználóként a telepítő a junction és a szimbolikus link tényleges helyét regisztrálja. Egy később átirányított link nem változtatja meg a telepítési célt. Emelt telepítésnél a Windows által tiltott átirányítás helyett válaszd a tényleges, rendszergazda által felügyelt mappát. Törött vagy körkörös link nem használható. Hálózaton a megosztási és NTFS írási jog, a szabadhely-lekérdezés és az alkalmazás futtatásának engedélyezése is szükséges. UAC alatt a hálózati meghajtóbetűjel eltűnhet, ilyenkor UNC elérési utat használj.
- Az eltávolítót a Gépház → Alkalmazások alatt vagy a telepítési könyvtárban lévő unins000.exe fájllal indíthatod. A személyes adatok külön kérdése alapból **Nem**. Jóváhagyás esetén az adott fiók helyi KSClient könyvtára törlődik, beleértve a hordozható példányokkal közös profilt is. A zárolt és átirányított tartalom megmaradhat. Csendes eltávolítás mindig megőrzi a profilt.

## Parancssori telepítés

Az EXE könyvtárában nyiss PowerShellt. A csendes parancsokat csak jogosult, a licencet ismerő telepítő futtassa. Automatizáláshoz add meg a hatókört és az újraindítási szabályt is.

```powershell
$exe = ".\KS-Client-1.1.0-Setup.exe"
Start-Process -FilePath $exe -Wait -ArgumentList '/CURRENTUSER /SILENT /NORESTART /LANG=hu /TASKS="desktopicon,startmenu" /DIR="D:\Játékok\KS Client" /LOG="D:\Játékok\ks-install.log"'
Start-Process -FilePath $exe -Wait -ArgumentList '/ALLUSERS /VERYSILENT /SUPPRESSMSGBOXES /NORESTART /LANG=en /TASKS="startmenu" /LOG="C:\Windows\Temp\ks-machine.log"'
```

A napló szülőmappája létezzen. Alapból a Setup a felhasználó ideiglenes mappájában is naplóz. A /SILENT mutatja a folyamatot, a /VERYSILENT ezt is elrejti. Egyik sem ad adminjogot. A csendes frissítést az alkalmazás bezárása után időzítsd. A /NOCLOSEAPPLICATIONS kikapcsolja az automatikus bezárást. Újratelepítésnél a csendes parancs javítást jelent. Régebbi kiadáshoz ezen felül /ALLOWDOWNGRADE=1 kell. A csendes telepítő a végén nem indítja el a játékot. A feladatnevek desktopicon, startmenu és startup. A [gyári paraméterlista](https://jrsoftware.org/inno-setup/documentation/topic_setupcmdline.htm) tartalmazza a további lehetőségeket.

## Együttműködés az automatikus frissítővel

Az 1.1.0 stabil kiadás címkéje v1.1.0, a Windows-csomag KS-Client-1.1.0-Setup.exe. Az 1.0.87 ezt is felismeri, majd a telepítő varázslója kér megerősítést. Az 1.1.0-tól a frissítő a stabil kiadásokat követi. Engedélyezett automatikus telepítésnél az Inno folyamatjelzőt mutat. Csak a nyilvántartott, egyező mappában enged verziónövelést, utána egyszer újraindítja a klienst. A Linux és a macOS kísérleti csomagjai egyszeri, kézi telepítések. A GitHub-kiadáshoz pontosan egy EXE tartozik, ugyanaz a fájl szolgál kézi telepítéshez és frissítéshez. A kliens ellenőrzi a csatornát, a címkét, a fájlnevet, a letöltési URL-t, a méretet és a SHA-256 értéket.

A kliens felhasználóként töltse le és ellenőrizze a csomagot, majd engedje el a fájlokat. A Program Files frissítéshez a telepítő kérjen UAC-jóváhagyást. Soha ne adj általános módosítási jogosultságot a programkönyvtárnak. Egyszerre egy Setup fusson. A befejező oldalon indított launcher egyszer kihagyja az indításkori frissítéskeresést. A régi, Go telepítőt készítő GitHub Actions helyett a helyi Inno folyamatot használd.

## Kódaláírás, letöltési hiba és téves riasztás

A helyi EXE **aláíratlan**. Az aláíráshoz a jogosult nevére kiállított, megbízható kódaláíró tanúsítvány, annak hozzáférhető privát kulcsa vagy felhős aláíró szolgáltatás és a Windows SDK SignTool programja szükséges. A kulcsot, jelszót ne tedd a repóba. A fájl SHA-256 értékét mindig a végleges, aláírt fájlról tedd közzé.

1. Először a saját launcher és a saját binárisok aláírását végezd el. A kiadó cégnév egyezzen a tanúsítvány adataival.
2. Az Inno IDE **Tools → Configure Sign Tools** menüjében hozz létre **KSsign** nevű bejegyzést. A SignTool legyen elérhető a PATH-ban, vagy adj meg teljes útvonalat. A mintában cseréld a jelölőt a megfelelő tanúsítvány ujjlenyomatára. A /sha1 a tanúsítványt választja ki, a fájl és az időbélyeg kivonata SHA-256.

```text
signtool.exe sign /sha1 TANUSITVANY_UJJLENYOMAT /fd SHA256 /tr http://timestamp.digicert.com /td SHA256 $f
```

3. A szkriptben vedd ki a pontosvesszőt a SignTool és SignedUninstaller sorok elől, majd az IDE-ben fordíts. A Build.ps1 szándékosan mellőzi a gép saját IDE-s aláíróbeállításait. Az [Inno SignTool dokumentáció](https://jrsoftware.org/inno-setup/documentation/topic_setup_signtool.htm) és a [Microsoft aláírási útmutató](https://learn.microsoft.com/en-us/windows/win32/seccrypto/using-signtool-to-sign-a-file) részletezi a beállítást.

```powershell
signtool.exe verify /pa /v .\KS-Client-1.1.0-Setup.exe
Get-AuthenticodeSignature -LiteralPath .\KS-Client-1.1.0-Setup.exe
Get-FileHash -Algorithm SHA256 -LiteralPath .\KS-Client-1.1.0-Setup.exe
```

4. Indítási hiba esetén először nézd meg, hogy valóban a teljes fájl töltődött-e le, létezik-e még az útvonal, és van-e futtatási jog. Vesd össze a hash-t a hiteles forráséval. Ellenőrizd a Windows Biztonság védelmi előzményeit és a céges alkalmazásvezérlési szabályokat. Eltérés, észlelés vagy ismeretlen forrás esetén állj meg. A futás előtti tiltásról az Inno még nem tud saját hibaüzenetet adni.
5. [A Microsoft fájlfeloldási útmutatója](https://learn.microsoft.com/powershell/module/microsoft.powershell.utility/unblock-file) szerint letöltött fájl feloldását csak ellenőrzött, biztonságos eredetű fájlnál mérlegeld. Ha csak az internetről származás jelölése a kérdés és nincs vírusvédelmi vagy szervezeti tiltás, az adott fájl Tulajdonságok → Általános lapján jelenhet meg a Tiltás feloldása opció. Vírusriasztás esetén ne oldd fel a fájlt, ne állíts be kivételt és ne kapcsold ki a védelmet.
6. Tévesnek vélt riasztásnál jegyezd fel a fájl hash-ét, nevét, a motor és az adatbázis verzióját, az észlelés pontos nevét és a forrást. Ellenőrizd az eredeti csomagot, a buildnaplót és a kiadói aláírást. A minősítést az érintett gyártó vizsgálhatja felül. A [SmartScreen](https://learn.microsoft.com/microsoft-edge/privacy-whitepaper) a letöltés hírnevét is értékeli, ezért az aláírás és a sikeres helyi vizsgálat sem garantál riasztásmentességet.

## Kiadási csomag és tesztek

A `stage.py` a GitHub-kiadási leírás végére teszi a **License and EULA** és a **Third-party notices** hivatkozást. A linkek az adott kiadás fájljaira mutatnak. A változáslista egyezik a kliensben megjelenő angol listával.

Minden stabil kiadást először a `KS-Client-Updates` tárolóban tegyél közzé. Utána futtasd a `python inno/mirror_release.py v1.1.6` parancsot az aktuális taggel. A parancs a `KS-Client` tárolóban is létrehozza a taget és a kiadást, majd közzététel előtt összeveti a feltöltött fájlok méretét és SHA-256 értékét az eredetivel. A tag dokumentációt tartalmaz. A kész telepítő a kiadás Assets szakaszából tölthető le.

Az ellenőrzés és a helyi Git-commit után a projekt gyökeréből futtasd a `python inno/stage.py` parancsot. A közzétehető fájlokat az `inno/qa/public-183/assets` mappában készíti elő. A kiadás leírása a mellette lévő angol `notes.md`. A verziókód a következő kiadáskor automatikusan változik. A fájlok feltöltése előtt ellenőrizd a nevet, a méretet és a SHA-256 értéket. Csak az assets tartalmát használd, a teljes qa mappát soha ne tedd közzé.

A Node.js és Playwright alapú ellenőrzéseknél a KS_APP_DIR a payload/runtime/Electron/resources/app könyvtárra mutat, a KS_CHROMIUM a tesztböngésző EXE-je. A `node tests/compat_183.cjs` az effekteket, a szűrést, a menügombokat és a változáslistát ellenőrzi. A `node tests/bench_183.cjs` offline WebGL-terhelést mér. A `node tests/menu_bench_183.cjs` összehasonlításhoz a KS_PRIOR_DIR változó az 1.0.83 menügyorsítás előtti próbacsomag megfelelő könyvtárára mutasson.
