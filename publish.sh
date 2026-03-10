#!/bin/sh

# 使用本地安装的 vsce
VSCE_CMD="./node_modules/.bin/vsce"

# 检查 vsce 是否存在
if [ ! -f "$VSCE_CMD" ]; then
    echo "错误: 未找到本地 vsce。请先运行 'npm install'。"
    exit 1
fi

# 检查 Git 状态
if [ -n "$(git status --porcelain)" ]; then
    echo "检测到未提交的更改。"
    git status --short
    printf "是否自动提交这些更改以继续发布? (y/n): "
    read commit_choice
    if [ "$commit_choice" = "y" ] || [ "$commit_choice" = "Y" ]; then
        git add .
        git commit -m "chore: prepare for release"
        echo "已提交更改。"
    else
        echo "发布已取消。请先提交或清理更改。"
        exit 1
    fi
fi

# 获取当前版本
CURRENT_VERSION=$(node -p "require('./package.json').version")
echo "当前版本: $CURRENT_VERSION"

# 提示选择发布类型
echo "请选择发布类型:"
echo "1) Patch (补丁版本: 0.0.x -> 0.0.x+1)"
echo "2) Minor (次版本: 0.x.0 -> 0.x+1.0)"
echo "3) Major (主版本: x.0.0 -> x+1.0.0)"
echo "4) Package only (仅打包 .vsix，不发布)"
printf "输入选项 (1-4): "
read choice

case $choice in
    1)
        echo "正在发布 Patch 版本..."
        $VSCE_CMD publish patch
        ;;
    2)
        echo "正在发布 Minor 版本..."
        $VSCE_CMD publish minor
        ;;
    3)
        echo "正在发布 Major 版本..."
        $VSCE_CMD publish major
        ;;
    4)
        echo "正在打包 .vsix..."
        $VSCE_CMD package
        ;;
    *)
        echo "无效选项"
        exit 1
        ;;
esac

if [ $? -eq 0 ]; then
    echo "操作成功完成！"
else
    echo "操作失败，请检查错误信息。"
    echo "提示：如果是第一次发布，请先运行 '$VSCE_CMD login <publisher>' 进行登录。"
fi
