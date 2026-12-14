# KS Client Beta 1.0.81 – Megbízhatóbb telepítő

[English release notes](https://github.com/epicjatekosok/KS-Client-Updates/blob/main/RELEASE_BETA_181_EN.md)

- A telepítő védi a fájlcserét és a visszaállítást az ablakbezárástól és a párhuzamos telepítésektől.

A telepítő ablaka a fájlcsere és a takarítás végéig nyitva marad. Egy adott célmappában egyszerre egy telepítő dolgozhat. Ha a korábbi fájlokat nem sikerül teljesen visszaállítani, a telepítő jelzi a hibát, és nem kínálja fel a részben frissített kliens indítását.

## A telepítő ellenőrzése

Az offline Setup EXE a Portable ZIP pontos másolatát és a saját natív Windows-telepítőkódját tartalmazza. A kiadási ellenőrzés kiterjed a ZIP bájtpontos egyezésére, a kibontásra, a meglévő példány frissítésére, valamint elérhetőség esetén a Microsoft Defender vizsgálatára. A kiadás mellett megtalálható a fájlok ellenőrzőösszege és az Authenticode-aláírás állapota.

A Trapmine korábbi Setup EXE-kre gépi tanuláson alapuló jelzést adott. A jelzéseket elküldtük a gyártónak felülvizsgálatra. A mostani javítások az igazolt telepítési hibákat kezelik. A Trapmine döntése még függőben van.
