FROM node:18-alpine

# 替换为阿里云镜像源，解决连接失败问题
RUN sed -i 's/dl-cdn.alpinelinux.org/mirrors.aliyun.com/g' /etc/apk/repositories

# 更新 apk 索引并安装 git 和 VS Code Server 在 Alpine 上所需的依赖
RUN apk update && apk add --no-cache git libstdc++

# 安装额外的 OS 包
# RUN apt-get update && export DEBIAN_FRONTEND=noninteractive \
#     && apt-get -y install --no-install-recommends <your-package-list-here>

# 安装全局 npm 包 (如果需要)
# RUN npm install -g <your-package-list-here>
