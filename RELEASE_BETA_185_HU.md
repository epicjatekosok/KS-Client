## KS Client Beta 1.0.85

- A telepítő új telepítéskor és frissítéskor is bejelöli az asztali parancsikont, akkor is, ha legutóbb kihagytad. A pipát továbbra is kiveheted.
- A kliens indításkor eltávolítja a már telepített és a régebbi verziók gyorsítótárazott telepítőit. Az újabb letöltéseket, a Letöltések mappát, a beállításokat és a bejelentkezési adatokat megőrzi.
- A régi frissítőprogramokat és a megszakadt letöltések ideiglenes fájljait 48 óra elteltével takarítja ki.
- A saját és más játékosok profilján újra elérhető a Kirka Stats gomb az éppen megnyitott játékos azonosítójával. Megerősítő ablak mögött a gomb eltűnik.
- A KS Settings az érintett kapcsolók alatt jelzi, ha például az élsimítás, a textúraszűrés, a videókártya vagy egy betöltéskor aktiválódó effekt módosítása újraindítást igényel. Azonnal újraindíthatod a klienst, vagy elmentheted a beállításokat későbbre. Az újraindítással kilépsz az aktuális meccsből.
- A No Texture az eredeti veszteségmentes képet használja. A korábbi szélkorrekció eltávolításával megszűntek az elcsúszott vonalak a falakon és a padlón. A régi KS-textúra automatikusan frissül, az egyéni térképtextúrákat megőrizzük.

Az eltávolító az Electron bezárása közben legfeljebb két másodpercig újraellenőrzi az átmeneti fájlzárolásokat.

Sikeres helyben frissítés után a telepítő eltávolítja a régi telepítőből visszamaradt Electron 45.3.2 indítókat és könyvtármásolatokat, ha a fájlnév és a SHA-256 is egyezik.
