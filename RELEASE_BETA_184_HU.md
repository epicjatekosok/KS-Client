## KS Client Beta 1.0.84

- A Kirka 0.44.6 átnevezett szobamezői miatt kiesett a játékosszám, a pályanév, a szobaazonosító és a regionális válaszidő. A javítás után mind a hat régió listája betöltődött.
- Javítottuk a ranglistáról és a klántagok közül megnyitott profilokat. A leltár első lekérése hosszú játékosazonosítóval is működik.
- A Kirka Stats külön jelöli a közölt KDR-t és az összes ölésből, illetve halálból számolt arányt. A rangsorolt táblázat a közzétett értékelést részesíti előnyben.
- A Ranked oldal közvetlen megnyitáskor is a lobby FPS-beállítását követi. A meccsben a játékhoz választott korlát érvényes.
- A Kirka TV először a fő lejátszót indítja el. A látható előnézetek egymás után töltődnek be, így kisebb a CPU-terhelés csúcsa megnyitáskor és görgetéskor.
- Korlátlan FPS mellett az eredeti és a saját lövéseffektekkel is előfordultak 17–18 ms-os szünetek. A kiváltó ok további vizsgálatot igényel.

### Az 1.0.83 ellenőrzése

A beszélgetés és a Git-előzmények alapján a kreditelfogyás után folytatódott a munka. Az 1.0.83-ban már megjelent az egyetlen telepítő, az asztali és tálcás választás, az angol GitHub-leírás és a két nyelvű beépített változásnapló. A lövedék feje, a csík és a becsapódás külön színezését, valamint a Settings és a klánok színeit a korábbi élő próbán a játékos visszaigazolta.

Az elmaradt rész a teljes Kirka-változáslista összevetése, az új menük terhelésének utóellenőrzése és az azonos meccsen belüli korlátlan összehasonlítás volt. Az 1.0.84 külön frissítésként jut el az 1.0.83 felhasználóihoz. A diagnosztikai kliens, az ideiglenes mérőkód és a nyers adatok kimaradtak a kiadásból.

### A Kirka 0.44.6 változásainak hatása

A 2026. december 16-i változásokat a játék saját Hub → News oldalán ellenőriztem. Az alábbi megállapítások a KS integrációjára vonatkoznak.

| Terület | Ellenőrzés és eredmény |
| --- | --- |
| Nyilvános szerverlista | A régiók új kulcsokon adják vissza a létszámot, a szoba azonosítóját és a pályát. A régi olvasó mind az öt vizsgált EU-szobát elutasította. A javítás után az EU, NA, SA, Ázsia, India és Óceánia egy későbbi mintájában 28 szobából 28-nak olvasható volt a pályája és azonosítója. A közös folyamat azonosítója külön mező marad. |
| Profilok, botok és rangsor | A hosszú azonosítós régi profilkérés 403-at kapott. Az egyező UUID-vel ellenőrzött publikus Kirka Stats profil betöltődött. A hosszú azonosítóval megnyitott első leltárhoz a kliens most feloldja a rövid azonosítót is. A valódi Electron-olvasó mindkét úton 393 sort kapott. A mintaprofil még csak összesített ölést és halált adott, ezért az ebből számított K/D külön feliratot kapott. A közölt KDR-t, a nullát és a külön rangsorolt értékelés elsőbbségét tesztadatokkal is ellenőriztem. A három régi rangsorolt adatforrás üres listát küldött. Az új rangsor értékeit élő adat nélkül nem lehet igazolni. |
| Ranked és várólista | A Hub Ranked menü közvetlen indítása több helyen meccsnek számított. A javítás megtartja a menülimitet, a tényleges játékhoz tartozó egérzár feloldja azt. A normál meccslinkek és az eredményablak kezelése megmaradt. Az új rangsorolt sorba nem léptem be. |
| Aukciók, klánfestés, privát csere | Az Auctions, a klánoldalak, a Market és a többi Hub-fül élőben betöltődött. A kereskedési kártyák, a keresés, a legördülő menük és a megerősítő ablak elsőbbsége helyi böngészőtesztben működött. Nem volt új élő privát csere, licit, vásárlás vagy klánfestés-feltöltés. |
| Lövedékek, PBR és textúrák | A korábbi effektjavítás kezeli a köztes fxMain függvényt. A csomagolt WebGL-teszt külön ellenőrizte a lövedék és a csík képpontjait, a becsapódás átlátszóságát, a más anyagoktól való elkülönítést, valamint az alap, 2×, 4× és 8× szűrést élsimítás nélkül. Az összes PBR-skin kinézetét nem ellenőriztem külön. A régi anyagok automatikus kiterjesztése minden textúrára elmaradt, mert az adattextúrákat is érintené. |
| Gránátok, hang, nézőmód, mozgás és AFK | Átnéztem a kliens vonatkozó eseménykezelőit és grafikai illesztéseit. Nem találtam igazolt KS-ütközést. A gránát hangját, a nézőmódot, az iránygombok prioritását és a szerver inaktivitási idejét nem módosítottam. Ezek mindegyikére külön játékteszt nem történt. |

### Korlátlan meccspróbák

Azonos gépen, RTX 5070 Ti mellett a kliens indulási kapcsolói és a tényleges nulla FPS-limit is ellenőrizve voltak. A külön mérőben a két rajzolási ág ugyanabban a programban váltakozott. A kontroll az eredeti színnel, szélességgel és becsapódással rajzolt. A másik ág a Fire, Fire Trail és Burn beállítást használta. A mérés nem olvasott játékcsomagokat vagy rejtett játékállapotot.

Az első, egyperces mérésben a stabil, fókuszált minták 26,44 másodpercet adtak mindkét ágból. A lövedékrajzolások száma 2046,6 és 2042,8 volt másodpercenként. A kliens CPU-átlaga 14,97% és 15,15%, a teljes GPU fogyasztása 79,72 és 79,83 W volt. Egy rossz helyre tett mérőhívás miatt a képkockaidőket ebből a körből kizártam.

A javított mérőt külön böngészőben is ellenőriztem. A második körben 70 047 időzítést rögzítettem. Három másodperc bemelegítés után nyolc négymásodperces blokk következett A–B–B–A–B–A–A–B sorrendben. A fókuszált egérzár melletti idő mindkét oldalon 16 másodperc volt. A low értékek a leglassabb 1%, illetve 0,1% átlagos idejének reciprokai. A fizikai megjelenítés gyakoriságát ez a mérés nem mutatja.

| Mutató | Eredeti | Saját |
| --- | ---: | ---: |
| Átlagos képkockahívás/s | 1976,8 | 1960,1 |
| 1% és 0,1% low | 443,4 / 96,1 | 462,6 / 108,2 |
| P95 / P99 / P99,9 (ms) | 0,8 / 1,1 / 2,0 | 0,8 / 1,1 / 2,1 |
| Leghosszabb szünet (ms) | 17,8 | 18,0 |
| 16,67 ms feletti szünet | 17 | 13 |
| Ebből lenyomott bal egérgombbal | 9 | 4 |
| Lenyomott bal egérgomb ideje (s) | 6,05 | 8,37 |
| Képkockahívás/s lenyomott gombbal | 2032,3 | 1895,0 |
| Kliens CPU / teljes GPU | 15,29% / 38,79% | 15,22% / 34,93% |
| GPU teljesítményfelvétel | 83,36 W | 81,38 W |

Mind a 30 hosszú szünet a mért képkockafüggvények között jelentkezett. Ezekből 17 lenyomott bal gomb nélkül történt. A szomszédos szünetek közül 19 pár körülbelül fél másodpercre volt egymástól. Nem láttam 4 ms feletti vizsgált WebGL-olvasást vagy képfeltöltést, illetve 50 ms-os főszálfeladatot. A Chromium, a játék vagy a meghajtó pontos szerepe ebből nem állapítható meg.

A korábbi két külön korlátlan körben az eredeti és a saját átlag 2199,4 és 2122,9 hívás/s volt, lenyomott gombbal 2008,2 és 1906,4. A külön WebGL-terhelésben a lövedék és a becsapódás rajzolási párjának mediánja 2,54 és 2,93 mikroszekundum volt, 512 páronként egy szinkronizálással. A saját anyagoknak van mérhető költsége. A meccsben eltért a látott jelenet és a tüzelési idő, ezért a teljes különbség nem tulajdonítható az effekteknek. A minta nem igazol gyakoribb nagy akadást a saját effekteknél. A vizsgált 17–18 ms-os szünetek továbbra is nyitottak.

### Menüterhelés

A kliens összes Electron-folyamatának CPU-értékét és a teljes NVIDIA GPU terhelését mértem. A 881 ms-os CPU- és 739 ms-os GPU-minták rövidebb csúcsokat kihagyhatnak. A fókuszált bejárásban a menük aktív korlátja 45, a Kirka Settings korlátja 30 volt.

| Felület | Átlagos kliens-CPU | Átlagos teljes GPU |
| --- | ---: | ---: |
| Lobby az első betöltéssel | 0,52% | 4,00% |
| Ranked | 0,34% | 0,00% |
| My Clan | 0,54% | 0,33% |
| Market | 2,00% | 1,20% |
| Auctions | 0,57% | 3,25% |
| Store | 1,98% | 0,50% |
| Servers | 0,54% | 0,50% |
| Quests | 0,59% | 0,50% |
| Friends | 1,60% | 2,25% |
| Inventory | 3,51% | 1,50% |
| Kirka Settings | 0,50% | 0,29% |

A Kirka TV első rövid megnyitásakor 14,8%-os CPU-minta is előfordult. Két külön, azonos 16 mintás fókuszált megnyitási és görgetési próbában az 1.0.83 és 1.0.84 CPU-csúcsa 7,99% és 5,72% volt. A görgetéshez tartozó csúcs 7,99%-ról 2,91%-ra csökkent. A teljes időszak átlaga 1,34%-ról 1,56%-ra nőtt, a GPU fogyasztása 21,29-ről 23,15 W-ra változott. A javítás elosztja az előnézetek betöltését. Tartós fogyasztáscsökkenést ezek a minták nem igazolnak. A különböző oldalak mintái rövidek, és egyetlen gépről származnak.

### Kiadási ellenőrzés

Az elkülönített Windows 11-es tesztben a tiszta telepítés, az 1.0.83 → 1.0.84 frissítés, a parancsikonok, a regisztráció, az Electron önellenőrzése és az eltávolítás is sikerült. Mindkét telepítésnél 151 fájl ellenőrzőösszege egyezett. A csomagolt böngészőtesztek és a 14 Node-teszt átmentek. A Windows tálcára rögzítést, az emelt jogosultságú telepítést, a Windows 10-et és más hardvereket ebben a körben külön nem próbáltam.
