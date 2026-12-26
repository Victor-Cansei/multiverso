# O Multiverso — Catálogo Estático (GitHub Pages + Google Drive Restrito)

Projeto reorganizado para hospedar o front-end gratuitamente no **GitHub Pages** mantendo todos os arquivos pesados (CBZs, PDFs, vídeos, álbuns, tablaturas) no **Google Drive com acesso restrito**.

## Estrutura de Pastas

```text
multiverso/
├── .nojekyll                      # Garante publicação limpa no GitHub Pages
├── robots.txt                     # Pede aos buscadores para não indexar o site
├── index.html                     # Hub Central com busca global e estatísticas
├── hqs.html                       # 49 edições de Batman (#402–#450)
├── albuns.html                    # Discoteca (efeito vinil em CSS puro)
├── filmes.html                    # 26 títulos únicos (8 completos + 18 em cadastro)
├── series.html                    # Séries
├── livros.html                    # Livros (PDF / EPUB)
├── tablaturas.html                # Tablaturas & Partituras
├── games.html                     # Biblioteca de Games com barra de progresso
├── cursos.html                    # Área de Aprendizado com progresso
├── assets/
│   ├── css/styles.css             # Design System unificado (Dark / Light mode)
│   └── js/
│       ├── drive.js               # Parser inteligente de links/IDs do Google Drive
│       ├── theme.js               # Navegação ativa, menu mobile e tema
│       └── catalog.js             # Busca, filtros, ordenação, modal e fallback local
├── data/
│   ├── config.json                # Configurações gerais e pastas principais do Drive
│   ├── *.json                     # Fonte única de dados de cada coleção
│   └── bundle.js                  # Gerado automaticamente (funciona offline via file://)
└── scripts/
    └── gerenciar_catalogo.py      # Utilitário Python ("back-end local")
```

## 1. Como configurar o Google Drive (Acesso Restrito)

1. Crie uma pasta no Google Drive (ex.: `Multiverso`) com subpastas para cada coleção (`HQs`, `Filmes`, `Livros`, etc.).
2. Clique com o botão direito na pasta principal -> **Compartilhar** -> em *Acesso geral*, mantenha **Restrito** e adicione apenas os e-mails Google autorizados (ex.: seu e-mail e o de amigos convidados) como **Leitor**.
3. Para vincular **uma pasta inteira** ao botão do topo de cada página, cole o link da pasta em `data/config.json` dentro de `pastas_drive`.
4. Para vincular **cada item individual** (ex.: cada HQ `.cbz`), você pode:
   - Colar o link de compartilhamento (`https://drive.google.com/file/d/ID/view?usp=sharing`), link de pasta (`/drive/folders/ID`) ou apenas o **ID** no campo `drive_url` do `data/<colecao>.json`; **OU**
   - Usar o script em lote com CSV (veja o passo 2).

> **Segurança:** mesmo que alguém descubra a URL do site no GitHub Pages, o Google Drive bloqueia o acesso se a pessoa não estiver logada em uma conta Google autorizada. **Atenção:** o repositório do GitHub precisa ficar *Público* se você usar GitHub Pages no plano gratuito — portanto, nunca salve senhas, dados pessoais ou links marcados como "Qualquer pessoa com o link".

## 2. Como usar o gerenciador Python (`scripts/gerenciar_catalogo.py`)

O script funciona tanto com **menu interativo** (só executar sem argumentos) quanto via linha de comando:

```bash
# Ver quantos itens estão sem Drive ou com metadados pendentes
python scripts/gerenciar_catalogo.py pendentes

# Exportar planilha CSV pronta para preencher os links do Drive em lote
python scripts/gerenciar_catalogo.py modelo-csv hqs

# Importar o CSV preenchido (atualiza hqs.json e regenera bundle.js automaticamente)
python scripts/gerenciar_catalogo.py mapear-drive hqs modelo_drive_hqs.csv

# Ler uma pasta local de arquivos (.cbz, .mp4, .pdf...) e criar novos rascunhos no JSON
python scripts/gerenciar_catalogo.py importar-pasta hqs "D:/Quadrinhos/Batman"

# Sempre que editar um JSON manualmente, rode sync para atualizar o modo offline (file://)
python scripts/gerenciar_catalogo.py sync
```

## 3. Como publicar no GitHub Pages

1. Crie um repositório no GitHub (ex.: `multiverso`) e envie **todo o conteúdo desta pasta** (com `index.html` na raiz do repositório).
2. No repositório, vá em **Settings → Pages**.
3. Em *Build and deployment*, selecione **Deploy from a branch**, escolha a branch `main` e a pasta `/ (root)`, e clique em **Save**.
4. Aguarde cerca de 1 minuto e acesse o endereço gerado (`https://seu-usuario.github.io/multiverso/`).

## Notas sobre a migração do protótipo original

- Todos os caminhos locais `C:\Users\victo\OneDrive\Desktop\Teste\...` foram convertidos para caminhos relativos (`index.html`, `hqs.html`, etc.).
- O arquivo `filmes.html` original continha **59 cards**, dos quais **33 eram cópias idênticas** de template (`Superman - Last Son Of Krypton (2026)`). Elas foram removidas e os **26 títulos únicos** foram preservados (8 completos + 18 sinalizados com `"pendente": true`).
- O arquivo `hq.html` original tinha **49 edições** (`#402` a `#450`) com **49 capas únicas**. Todas foram preservadas em `data/hqs.json`; as edições `#414` a `#450` (com placeholder *Victims!*) foram marcadas com `"pendente": true` para facilitar sua revisão.
- Os caminhos `file:///D:/Filmes/...` não funcionam em sites HTTPS (GitHub Pages), mas foram preservados no campo `arquivo_local` de `data/filmes.json` apenas como referência enquanto você sobe os arquivos para o Drive.
- Em `albuns.html`, a imagem externa do disco de vinil da Wikipedia foi substituída por um vinil renderizado em **CSS puro**, carregando instantaneamente sem depender de link externo.
