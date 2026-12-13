# KS Client Beta 1.0.77 – Részletes változáslista

## Meccs közbeni rajzolás és hang

A játék ugyanazt a 8×8-as lebegőpontos adattextúrát sokszor újra feltöltheti. A kliens mind a 256 összetevőt bitenként összeveti az előző állapottal. A változatlan adatot kihagyja, a módosított értékeket továbbítja. Más írás, eltérő feltöltési mód vagy a grafikus környezet elvesztése esetén a gyorsítótár érvényét veszti. A rajzolási célként használt textúrákat kihagyja az optimalizálásból.

Amíg a játék rögzíti az egeret, a takart menüelőnézetek szünetelnek. A térhangzás folyamatos mozgásnál kevesebb időzítőt igényel. A korlátlan mód továbbra is a Chromium saját képkockáit használja, új FPS-korlát nélkül.

## Alacsony képkockasebesség

Az adaptív felbontás tartós terhelés esetén lép működésbe. Ha a 720p javulást hoz, de három további mérés alatt is túl alacsony az FPS, a kliens hamarabb próbálja ki az 540p-t. Ha ez a lépés kevés javulást hoz, visszaáll 720p-re. A folyamatban lévő kalibrációt egy ismételt jelzés már nem indítja újra. A profil FPS-beállításának kézi felülírásakor a felület az egyéni profilt jelzi.

## Egér és képkockaütemezés

A 125–4000 Hz-es bemenet továbbra is külön kapcsoló nélkül használható. A kliens nem változtat az érzékenységen és nem illeszt be köztes mozgásokat. Fix FPS mellett a pontos időzítés a már eltelt üzenetküldési időt levonja a várakozásból. A diagnosztika több esemény esetén is beleszámítja az utolsó egérmozgást. A böngészőnek átadott minták száma, a mozgást tartalmazó képkockák száma és a monitor képfrissítése eltérhet.

## A tesztek határai

Két élő Windows-meccsben, erős géppel és 1000 Hz-es egérrel az átlagok vegyesen alakultak. A második összehasonlításban kevesebb lassú szakaszt mértünk, de maradtak rövid szünetek a képkockák között. A magasabb frekvenciákhoz generált bemenetet használtunk. A korlátozott processzorral és szoftveres rajzolással végzett mérésből nem állapítható meg minden integrált GPU teljesítménye, illetve az összes fekete villanás megszűnése.

## Windows

A telepítő és a külön mappába kicsomagolható Portable ZIP ugyanazt az Electron-változatot és a korábban elfogadott licencverziót használja. Windows 7-es csomag nem készül.
