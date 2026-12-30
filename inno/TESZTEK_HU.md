# KS Client 1.0.82 – tesztjegyzőkönyv és kiadás előtti lista

A próbagép Windows 11 Pro x64, 10.0.26300. A gyártási és a tesztfordítás Inno Setup 7.1.1 x64. A teszttelepítés saját GUID-ot, tesztregisztrációt és saját parancsikonokat kapott. Így a gépen működő KS Client és annak adatai változatlanok maradtak. A végfelhasználói EXE-t fájlként ellenőriztem, az installálási próbákat a külön QA-kiadással futtattam.

## Ellenőrzött eredmények

- [x] Az eredeti 1.0.80 Portable ZIP SHA-256 értéke egyezik az eredeti kiadáséval. A Go-indító tesztjei átmentek, beleértve a pontos GitHub fájlnév és letöltési útvonal vizsgálatát.
- [x] A végleges Setup 117 583 184 bájt, AMD64, PE32+, Windows GUI, 1.0.82.0 fájlverzió. Az Inno a forrásokat hibamentesen lefordította. Nincs Authenticode-aláírás.
- [x] A kész telepítő helyi Defender-vizsgálata nem talált fenyegetést. A szignatúraadatbázis verziója 1.467.78.0. Külső minősítés nem történt.
- [x] Tiszta felhasználói próbatelepítés, magyar és angol naplók, /CURRENTUSER /VERYSILENT /SUPPRESSMSGBOXES /NORESTART /DIR /LOG /TASKS. Az asztal, a Start menü és az Indítópult három hivatkozása létrejött, majd eltávolításkor megszűnt.
- [x] Ékezetes, szóközös útvonal. NTFS junction közvetlen célként és valódi könyvtár-szimbolikus link szülőként. A regisztrált mappa a tényleges cél. A Windows útvonalvédelme aktív maradt. A link létrehozásához kellett emelés, a telepítéshez nem.
- [x] A nem írható cél próbájában a szülőmappa helyén fájl volt. A Setup érthető magyar szöveggel megállt, nem hozott létre alkalmazásbejegyzést.
- [x] Az eredeti 1.0.80 Portable tartalma és az eredeti Go-telepítővel azonos mezőkkel felépített teszt-registry alapján helyben frissült 1.0.82-re. A régi tesztkulcs és régi eltávolító eltűnt. A tesztet leállított és futó Electron klienssel is elvégeztem. A futó próbán a KSClientGame.exe saját offline tesztablaka futott, élő mérkőzés nem volt.
- [x] A kezdeti próba során a Restart Manager négy Electron-folyamatot talált és nem tudta mindet bezárni. Az új változat normál ablakbezárási kérése után a Restart Manager nem talált zárolást, a frissítés 0 kóddal végzett. A folyamatot futó kliens eltávolításánál is ellenőriztem.
- [x] A QA-frissítés és a linkes telepítés után mind a 151 alkalmazásfájl SHA-256 értéke egyezett. A beépített Electron --ks-self-test sikerült.
- [x] Azonos verzió javítása, 1.0 rövid registry-verzió felismerése, 1.0.99 tesztbejegyzésről engedély nélküli csendes visszalépés elutasítása és kifejezett engedély esetén sikeres telepítés. A verziópróbák teszt-registry adatokat használtak.
- [x] A végső lzma2/ultra QA-csomaggal ismételt tiszta linkes telepítés, futó 1.0.82 javítása, zárt 1.0.80 átvétele, downgrade-védelem és csendes eltávolítás. A tesztregisztráció megszűnt. A felhasználó meglévő 1.0.81-es bejegyzése érintetlen maradt.

## Még elvégzendő, elkülönített kiadási ellenőrzés

- [ ] Tiszta Windows 10 1809 x64 és friss Windows 10, valamint tiszta Windows 11 x64 virtuális gépen külön teszteld a tényleges kiadási EXE-t. Ellenőrizd az elutasítást a minimális verzió alatt.
- [ ] Normál felhasználó, admin, másik fiók UAC-hitelesítése, /ALLUSERS és /CURRENTUSER. Ellenőrizd a regisztrációt, a közös és saját ikonokat, valamint a másik mód elutasítását.
- [ ] Interaktív magyar és angol telepítés, licenc, telepítési hely, négy opció, indítás és megszakítás. Próbáld ki a /SILENT megjelenő folyamatjelzőjét is.
- [ ] Egyedi D:\Játékok\KS Client mappa, UNC megosztás, átirányított vállalati profil, jogosultsághiány és betelt meghajtó. A megosztás tesztje közben szakítsd meg a kapcsolatot és ellenőrizd a naplót.
- [ ] Két valódi Inno kiadással 1.0 → 1.1 frissítés futó és zárt programmal. Teszteld élő játékkal, zárolt DLL-lel, újraindítással, párhuzamos telepítéssel, eltérő célmappával és megszakítással is.
- [ ] Az interaktív javítási és downgrade-kérdés mindkét válasza, adatok és előző verzió megőrzése elutasítás esetén.
- [ ] Tesztprofilból frissítés előtt és után hasonlítsd össze az adatokat. Próbáld az eltávolítást adatmegtartással, majd kifejezett adattörléssel, idegen fájllal és külső helyre mutató linkkel. Csak eldobható profilban válassz törlést.
- [ ] Ellenőrizd az éles aláírást, hitelesített frissítési láncot, GitHub-assetneveket és a letöltött EXE hash-ét. A valódi Windows-indítási tiltás eredeti oka, a SmartScreen minősítése és a Trapmine eredménye nincs igazolva.
