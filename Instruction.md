# Architektura Systemu: Local-First Universal File Manager

## 1. Wizja i Cel
Stworzenie ultra-szybkiego, zdecentralizowanego menedżera plików obsługującego zasoby lokalne, chmurowe i sieciowe z jednolitym widokiem metadanych offline oraz pełnym bezpieczeństwem kryptograficznym.

---

## 2. Fundament Technologiczny (Core Engine)
* **Język:** Rust (bezpieczeństwo pamięci, wydajność I/O).
* **Runtime:** `Tokio` (asynchroniczna obsługa strumieni).
* **Identyfikacja:** Content-Addressable Storage (CAS) oparty na **BLAKE3**.
* **Indeksowanie:**
    * **Shallow Scan:** Natychmiastowe pobieranie struktury (stat).
    * **Deep Scan:** Haszowanie i ekstrakcja metadanych w tle (IDLE).
    * **CDC (Content Defined Chunking):** FastCDC dla wersji wewnątrz *Collections*.

---

## 3. Warstwa Danych i VFS
* **Metadata Store:** `DuckDB` lub `SQLite` (lokalna baza metadanych).
* **Wyszukiwanie:** `Tantivy` (silnik Full-Text Search w Rust).
* **VFS Bridge:** `WinFSP` (Windows) / `FUSE` (Unix) do mapowania bazy na wirtualny napęd systemowy.
* **Cache:** Leniwe pobieranie zawartości z chmur/FTP z lokalnym buforem LRU (Least Recently Used).

---

## 4. Sieć i Komunikacja (P2P Mesh)
* **Protokół:** `libp2p` (QUIC transport).
* **Odkrywanie:** mDNS (lokalnie) + DHT/Relay (internet).
* **Topologia:** Mesh (bez centralnego serwera).
* **Dostęp Hybrydowy:**
    * **Direct Access:** Bezpośrednie łączenie ze źródłem (S3/FTP), jeśli jest dostępne.
    * **P2P Proxy:** Tunelowanie danych przez inny węzeł (np. domowy PC), gdy źródło jest za NAT-em.

---

## 5. Bezpieczeństwo i Konteksty (Spaces)
* **Izolacja:** Każdy "Space" posiada unikalny **Space Root Key** (XChaCha20-Poly1305).
* **Kryptografia:** Dane i metadane ze *Space: Work* są nieczytelne dla urządzeń spoza tego kontekstu.
* **Uprawnienia:** Capability-based security (np. tokeny **Biscuits**) – precyzyjna delegacja dostępu bez haseł.
* **Zero-Knowledge:** Hosty pośredniczące (Proxy) nie widzą treści przesyłanych paczek danych.

---

## 6. Synchronizacja i Spójność
* **Mechanizm:** Event Sourcing oparty na `.journal` (Append-only).
* **Logika Czasu:** **Vector Clocks** do ustalania kolejności zdarzeń bez centralnego zegara.
* **Wymiana Danych:** Merkle Tree Diff – przesyłanie tylko brakujących fragmentów dziennika (Delta Sync).
* **Konsolidacja:** Snapshotting bazy metadanych w celu zapobiegania puchnięciu dzienników.

---

## 7. Checklist do Audytu i Refaktoru

### Faza 1: Silnik Lokalny
- [ ] Implementacja `notify-rs` z filtrowaniem szumu systemowego.
- [ ] Integracja `DuckDB` jako głównego magazynu metadanych.
- [ ] Warstwa abstrakcji `Trait StorageProvider` dla wszystkich typów źródeł.

### Faza 2: Sieć i P2P
- [ ] Setup `libp2p` z obsługą Hole Punchingu.
- [ ] System szyfrowania `.journal` kluczami per Space.
- [ ] Mechanizm "Proxying" dla urządzeń offline względem źródła.

### Faza 3: Optymalizacja
- [ ] Implementacja `FastCDC` dla deduplikacji w wersjonowanych Kolekcjach.
- [ ] Ranking Spotlight oparty na heurystyce (częstotliwość użycia, kontekst Space).