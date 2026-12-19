<h1 id="memos">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/usememos/.github/refs/heads/main/assets/brand/lockup-on-dark.svg" />
    <img src="https://raw.githubusercontent.com/usememos/.github/refs/heads/main/assets/brand/lockup.svg" alt="Memos" width="220" />
  </picture>
</h1>

### 轻量级自托管个人笔记与想法记录应用（个性化定制版）

本项目基于开源项目 [usememos/memos](https://github.com/usememos/memos) 进行深度个性化定制，在保留原有极简风格、多端数据自持与高性能的基础上，新增了文件夹分类、文件名管理、全屏 Markdown 工具栏、自适应宽屏、自定义背景与网页图标等功能。

---

## 定制增强特性

- **展示宽度自适应**：桌面端默认根据浏览器宽度自适应展开（支持「自适应 / 标准窄屏 / 全宽」切换），告别两侧大片留白。
- **侧边栏收起与快捷导航**：
  - 桌面端侧边栏顶部支持一键收起与悬浮展开，阅读与写作更专注。
  - 左上角点击主页图标可直达主页，点击名称可快速切换「主页 / 发现 / 空间」。
- **主页与空间独立的文件夹 + 文件名分类（兼容历史数据）**：
  - 侧边栏默认展示 **「文件夹」** 视图（支持与 **「标签」** 视图一键切换），进入主页或空间时自动选中首个文件夹。
  - **主页与各空间文件夹相互独立**：主页与不同空间各自拥有独立的文件夹列表，互不串扰。
  - 支持文件夹的创建、重命名与删除（删除文件夹时内部笔记自动移入「未归类」，绝不误删数据）。
  - 点击「全部」、「未归类」或任意文件夹即可在侧边栏直接展开文件列表，点击直达笔记；文件列表每一项及笔记卡片三点菜单均支持 **编辑、重命名、移动、删除** 操作。
  - 原有历史笔记和 `#标签` 100% 兼容保留，无需手动迁移。
- **全屏编写与快捷键**：
  - 首页「有什么想法?」输入框默认展示两行高度，右上角支持一键进入全屏编写，顶部提供常用 Markdown 工具栏（撤销/重做、H1–H3 标题、粗体/斜体/删除线/行内代码、引用、无序/有序/任务列表、代码块、分割线、表格、链接），同时兼容富文本与源码模式。
  - 所有编辑入口（首页输入框、弹窗、行内编辑、全屏模式）均统一支持 `Cmd + S`（macOS）/ `Ctrl + S`（Windows/Linux）**就地保存**，保存后不关闭当前编辑页面，并在顶部居中显示轻量提示条（3 秒自动消失）。
- **图片插图与交互**：
  - 编辑器工具栏外露独立「插入图片」按钮，支持点击选择图片或直接粘贴（`Cmd/Ctrl + V`）/ 拖拽图片到正文当前光标位置；非图片附件仍自动归入底部附件区。
  - 编辑模式下鼠标悬停或点击正文图片，支持拖动左右边缘手柄直接调整显示大小。
- **单篇 Memo 导出**：
  - 笔记卡片菜单新增「导出」子菜单，支持纯前端 **导出为 Markdown（`.md`）** 与 **导出为 PDF**（浏览器打印排版，零服务器性能消耗），导出文件名自动取自笔记文件名、标题或正文首行。
- **日历农历与国家法定节假日**：
  - 左侧边栏小日历与完整日历视图均支持悬停 Tooltip 显示对应 **农历日期**，并自动拉取年度 **国家法定节假日 / 调休安排**，在法定节假日上标注小红点提示。
- **外部 Markdown 文档拖拽导入**：
  - 支持直接将本地 `.md` / `.markdown` 文件拖入网页任意位置（单次最多 10 个，单文件不超过 2MB），自动读取内容与文件名并保存到当前所在空间（主页或对应空间）的「未归类」中。
  - 单个文件导入后自动跳转到详情页查看与编辑；在「发现」页面拖入时会明确提示将公开发布到公共空间。
- **现代分栏登录页 + Bing 每日一图**：
  - 登录与注册页采用现代左右分栏布局，左侧展示 **Bing 每日一图**（后端 `/api/v1/bing-wallpaper` 代理并缓存 1 小时），右侧为紧凑纯净的表单区。
- **8 套内置主题**：在原版跟随系统、浅色、深色、纸张（Paper）基础上，新增 **晨雾蓝（Slate）**、**松烟绿（Sage）**、**极夜蓝（Midnight）**、**北欧灰（Nord）** 共 8 套主题，登录页与设置页均可切换。
- **自定义背景与网页图标 (Favicon)**：
  - 内置多款适配浅色与深色主题的简约背景，支持上传本地图片或填写图片链接，并支持 **模糊度（0–24px）** 与 **透明度（10%–100%）** 实时调节。
  - 支持通过链接、上传本地图片（PNG/SVG/ICO/WebP）或内置预设一键更换浏览器标签页图标；退出登录后依然保留自定义的图标、背景与主题设置。

---

## 快速安装（Docker）

仓库已配置 [GitHub Actions 云端自动构建](.github/workflows/build-custom-image.yml)，支持 **`linux/amd64`** 与 **`linux/arm64`**（兼容 OpenWrt / 树莓派 / NAS 等设备）。

### 1. 标准运行

```bash
docker run -d \
  --name memos \
  --restart unless-stopped \
  -p 5230:5230 \
  -v ~/.memos:/var/opt/memos \
  ghcr.io/covenoob/memos:latest
```

启动后在浏览器访问 `http://localhost:5230`（或 `http://你的服务器IP:5230`）。

### 2. 低内存设备 / OpenWrt 推荐运行方式

针对路由器或低内存设备（如 OpenWrt），建议配合 `GOGC` 与 `GOMEMLIMIT` 环境变量使用，可将日常内存占用稳定控制在 **25–40 MiB** 左右：

```bash
docker run -d \
  --name memos \
  --restart unless-stopped \
  --network host \
  -e GOGC=50 \
  -e GOMEMLIMIT=64MiB \
  -v /mnt/sda1/memos:/var/opt/memos \
  ghcr.io/covenoob/memos:latest
```

> 如需更换端口（例如 `5235`），增加 `-e MEMOS_PORT=5235` 即可。

### 3. Docker Compose

```yaml
services:
  memos:
    image: ghcr.io/covenoob/memos:latest
    container_name: memos
    restart: unless-stopped
    ports:
      - "5230:5230"
    environment:
      - GOGC=50
      - GOMEMLIMIT=64MiB
    volumes:
      - ~/.memos:/var/opt/memos
```

---

## 从官方原版无损升级

如果你之前已经部署了官方 `usememos/memos` 容器：

1. **备份原数据目录**（以 `/mnt/sda1/memos` 为例）：
   ```bash
   cp /mnt/sda1/memos/memos_prod.db /mnt/sda1/memos/memos_prod.db.bak
   ```
2. **拉取本定制版镜像并挂载原数据目录启动**：
   ```bash
   docker pull ghcr.io/covenoob/memos:latest
   docker stop memos && docker rm memos
   docker run -d --name memos --restart unless-stopped \
     --network host \
     -e GOGC=50 -e GOMEMLIMIT=64MiB \
     -v /mnt/sda1/memos:/var/opt/memos \
     ghcr.io/covenoob/memos:latest
   ```
3. 启动时会自动执行增量数据库迁移，原有账号、历史笔记、附件与标签全部保留，老笔记自动归入「未归类」。

---

## 本地源码开发

需要 **Go 1.27+**、**Node.js 24+** 与 **pnpm 11+**。

```bash
# 1. 安装前端依赖并启动开发服务器（:3001）
cd web
pnpm install
pnpm dev

# 2. 启动后端服务（:8081，在仓库根目录执行）
go run -buildvcs=true ./cmd/memos --port 8081 --data ./tmp-data
```

打包嵌入式全量静态资源：

```bash
cd web && pnpm release
```

---

## 开源协议

基于 [MIT License](LICENSE) 开源，感谢原项目 [usememos/memos](https://github.com/usememos/memos)。
