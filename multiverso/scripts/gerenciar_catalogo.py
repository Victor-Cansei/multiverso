#!/usr/bin/env python3
"""
O Multiverso — Gerenciador Estático do Catálogo (Python 3)

Como o GitHub Pages hospeda apenas arquivos estáticos, este script atua como
seu "back-end local": ele sincroniza data/bundle.js (para funcionar também ao
abrir os HTMLs direto do PC via file://), importa links do Google Drive em lote
via CSV e lê pastas locais para cadastrar novos itens automaticamente.

Uso via terminal:
  python scripts/gerenciar_catalogo.py sync
  python scripts/gerenciar_catalogo.py pendentes
  python scripts/gerenciar_catalogo.py modelo-csv hqs
  python scripts/gerenciar_catalogo.py mapear-drive hqs modelo_drive_hqs.csv
  python scripts/gerenciar_catalogo.py importar-pasta hqs "D:/Quadrinhos/Batman"

Ou dê dois cliques / rode sem argumentos para abrir o menu interativo.
"""

from pathlib import Path
import csv
import json
import re
import sys

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
BUNDLE_FILE = DATA_DIR / "bundle.js"

COLLECTIONS = [
    "hqs", "albuns", "filmes", "series",
    "livros", "tablaturas", "games", "cursos"
]

EXTS_BY_COL = {
    "hqs": {".cbz", ".cbr", ".pdf"},
    "albuns": {".mp3", ".flac", ".m4a", ".zip"},
    "filmes": {".mp4", ".mkv", ".avi"},
    "series": {".mp4", ".mkv", ".avi"},
    "livros": {".pdf", ".epub", ".mobi"},
    "tablaturas": {".pdf", ".gp", ".gp3", ".gp4", ".gp5", ".gpx"},
    "games": {".iso", ".zip", ".7z", ".rar"},
    "cursos": {".pdf", ".mp4", ".zip"},
}


def load_json(name: str):
    path = DATA_DIR / f"{name}.json"
    if not path.exists():
        return {} if name == "config" else []
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def save_json(name: str, data):
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    path = DATA_DIR / f"{name}.json"
    with path.open("w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def sync_bundle():
    """Gera data/bundle.js espelhando todos os JSONs para uso offline (file://)."""
    bundle = {"config": load_json("config")}
    total = 0
    for col in COLLECTIONS:
        items = load_json(col)
        bundle[col] = items
        total += len(items)

    js_content = (
        "// Gerado automaticamente por scripts/gerenciar_catalogo.py sync\n"
        "// Mantém o catálogo funcionando localmente (file://) além do fetch() no GitHub Pages.\n"
        f"window.MULTIVERSO_DATA = {json.dumps(bundle, ensure_ascii=False, indent=2)};\n"
    )
    BUNDLE_FILE.write_text(js_content, encoding="utf-8")
    print(f"[OK] data/bundle.js atualizado ({total} itens em {len(COLLECTIONS)} coleções).")


def show_pending():
    """Mostra quantos itens ainda estão sem link do Drive ou com metadados pendentes."""
    print("\n=== STATUS DO ACERVO ===")
    for col in COLLECTIONS:
        items = load_json(col)
        sem_drive = sum(1 for i in items if not str(i.get("drive_url", "")).strip())
        pendentes = sum(1 for i in items if i.get("pendente"))
        print(
            f"  {col:<11} | Total: {len(items):>3} | "
            f"Sem Drive: {sem_drive:>3} | Metadados pendentes: {pendentes:>2}"
        )


def export_csv_template(col: str):
    """Exporta um CSV (UTF-8 com BOM, separador ';') para colar links do Drive em lote."""
    if col not in COLLECTIONS:
        print(f"[ERRO] Coleção inválida: {col}. Opções: {', '.join(COLLECTIONS)}")
        return
    items = load_json(col)
    out = ROOT / f"modelo_drive_{col}.csv"
    with out.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.writer(f, delimiter=";")
        writer.writerow(["id", "edicao_ou_ano", "titulo", "drive_url", "drive_tipo"])
        for it in items:
            ref = it.get("edicao") or it.get("ano") or ""
            tipo = it.get("drive_tipo") or "arquivo"
            writer.writerow([it.get("id", ""), ref, it.get("titulo", ""), it.get("drive_url", ""), tipo])
    print(f"[OK] Modelo exportado para: {out}")
    print("     Preencha a coluna 'drive_url' (link completo ou ID do Google Drive) e rode:")
    print(f"     python scripts/gerenciar_catalogo.py mapear-drive {col} {out.name}")


def import_drive_csv(col: str, csv_path: str):
    """Lê um CSV preenchido e injeta drive_url / drive_tipo no JSON correspondente."""
    if col not in COLLECTIONS:
        print(f"[ERRO] Coleção inválida: {col}.")
        return
    path = Path(csv_path)
    if not path.exists():
        print(f"[ERRO] Arquivo não encontrado: {path}")
        return

    items = load_json(col)
    by_id = {str(it.get("id", "")).strip(): it for it in items}
    by_ed = {str(it.get("edicao", "")).strip().lower(): it for it in items if it.get("edicao")}

    with path.open("r", encoding="utf-8-sig", newline="") as f:
        sample = f.read(2048)
        f.seek(0)
        delim = ";" if sample.count(";") >= sample.count(",") else ","
        reader = csv.DictReader(f, delimiter=delim)
        atualizados = 0
        for row in reader:
            item_id = (row.get("id") or "").strip()
            ed = (row.get("edicao_ou_ano") or row.get("edicao") or "").strip().lower()
            drive_url = (row.get("drive_url") or row.get("link") or "").strip()
            drive_tipo = (row.get("drive_tipo") or "").strip()
            if not drive_url:
                continue
            target = by_id.get(item_id) or by_ed.get(ed)
            if target:
                target["drive_url"] = drive_url
                if drive_tipo in ("arquivo", "pasta"):
                    target["drive_tipo"] = drive_tipo
                atualizados += 1

    save_json(col, items)
    sync_bundle()
    print(f"[OK] {atualizados} link(s) do Drive importado(s) em data/{col}.json.")


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def import_local_folder(col: str, folder_str: str):
    """Lê arquivos de uma pasta local e cria rascunhos no JSON sem duplicar IDs."""
    if col not in COLLECTIONS:
        print(f"[ERRO] Coleção inválida: {col}.")
        return
    folder = Path(folder_str)
    if not folder.is_dir():
        print(f"[ERRO] Pasta não encontrada: {folder}")
        return

    valid_exts = EXTS_BY_COL.get(col, set())
    items = load_json(col)
    existing_ids = {it.get("id") for it in items}
    adicionados = 0

    for file in sorted(folder.iterdir()):
        if not file.is_file():
            continue
        if valid_exts and file.suffix.lower() not in valid_exts:
            continue
        stem = file.stem
        item_id = slugify(stem)
        if item_id in existing_ids:
            continue

        entry = {
            "id": item_id,
            "titulo": stem,
            "formato_arquivo": file.suffix.lstrip(".").upper(),
            "drive_url": "",
            "drive_tipo": "arquivo",
            "pendente": True
        }
        if col == "hqs":
            num_m = re.search(r"#\s*(\d+)", stem)
            num = int(num_m.group(1)) if num_m else 0
            entry.update({
                "serie": stem.split("#")[0].strip() if "#" in stem else "",
                "edicao": f"#{num}" if num else "",
                "numero": num,
                "roteiro": "",
                "arte": "",
                "publicacao": "",
                "ano": None,
                "capa": "",
                "sinopse": ""
            })
        elif col == "filmes":
            entry.update({
                "categoria": "standalone",
                "ano": None,
                "nota": None,
                "duracao": "",
                "diretor": "",
                "resolucao": "",
                "formato": "",
                "sinopse": "",
                "poster": "",
                "arquivo_local": file.name
            })
        elif col == "livros":
            entry.update({"autor": "", "paginas": None, "sinopse": "", "capa": ""})
        elif col == "tablaturas":
            entry.update({"compositor": "", "instrumento": "", "afinacao": "", "dificuldade": "", "notas": ""})

        items.append(entry)
        existing_ids.add(item_id)
        adicionados += 1

    save_json(col, items)
    sync_bundle()
    print(f"[OK] {adicionados} novo(s) item(ns) adicionado(s) em data/{col}.json.")


def interactive_menu():
    while True:
        print("\n=== O MULTIVERSO — Gerenciador ===")
        print("1. Sincronizar bundle.js (rodar após editar JSONs)")
        print("2. Ver resumo de pendências")
        print("3. Exportar modelo CSV para preencher links do Drive")
        print("4. Importar links do Drive de um CSV preenchido")
        print("5. Importar nomes de arquivos de uma pasta local")
        print("0. Sair")
        opt = input("\nEscolha uma opção: ").strip()

        if opt == "1":
            sync_bundle()
        elif opt == "2":
            show_pending()
        elif opt == "3":
            col = input(f"Coleção ({'/'.join(COLLECTIONS)}): ").strip().lower()
            export_csv_template(col)
        elif opt == "4":
            col = input(f"Coleção ({'/'.join(COLLECTIONS)}): ").strip().lower()
            csv_p = input("Caminho do CSV: ").strip().strip('"')
            import_drive_csv(col, csv_p)
        elif opt == "5":
            col = input(f"Coleção ({'/'.join(COLLECTIONS)}): ").strip().lower()
            pasta = input("Caminho da pasta local: ").strip().strip('"')
            import_local_folder(col, pasta)
        elif opt == "0":
            break
        else:
            print("Opção inválida.")


def main():
    args = sys.argv[1:]
    if not args:
        try:
            interactive_menu()
        except (KeyboardInterrupt, EOFError):
            pass
        return

    cmd = args[0].lower()
    if cmd == "sync":
        sync_bundle()
    elif cmd == "pendentes":
        show_pending()
    elif cmd == "modelo-csv" and len(args) >= 2:
        export_csv_template(args[1].lower())
    elif cmd == "mapear-drive" and len(args) >= 3:
        import_drive_csv(args[1].lower(), args[2])
    elif cmd == "importar-pasta" and len(args) >= 3:
        import_local_folder(args[1].lower(), args[2])
    else:
        print(__doc__)


if __name__ == "__main__":
    main()
