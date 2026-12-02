KIT_M = {
 "kit: Sperre fehlt":('with locked(path):\n            if a.command == "reset":','if True:\n            if a.command == "reset":'),
 "kit: Zeichenbereinigung":('return "".join(" " if ord(c) < 32 or ord(c) == 127 else c for c in safe).strip()','return safe.strip()'),
 "kit: UTF-8-Ersatz":('safe = str(text).encode("utf-8", "replace").decode("utf-8")','safe = str(text)'),
 "kit: Sperre 30 s":('STALE_SECONDS = 5','STALE_SECONDS = 30'),
 "kit: Rekursion":('except (ValueError, OSError, RecursionError) as e:','except (ValueError, OSError) as e:'),
 "kit: events Pflicht":('if not (valid(st) and isinstance(st.get("events"), list)):','if not valid(st):'),
 "kit: tmp aufraeumen":('    except BaseException:\n        try:\n            os.unlink(tmp)','    except BaseException:\n        try:\n            pass'),
 "kit: OSError fangen":('except (StateError, OSError) as e:\n        print("FEHLER: "','except StateError as e:\n        print("FEHLER: "'),
 "kit: reset loescht nicht":('                Path(path).unlink(missing_ok=True)\n                print("Zustand geloescht.")','                print("Zustand geloescht.")'),
 "kit: reset bei defektem Zustand":('                except StateError:\n                    cur = None','                except StateError:\n                    raise'),
 "kit: Zustandsordner":('    Path(lock).parent.mkdir(parents=True, exist_ok=True)\n','\n'),
 "kit: before ignoriert":('msg = before(st, a) if before else None','msg = None'),
}
