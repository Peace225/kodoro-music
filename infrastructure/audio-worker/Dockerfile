FROM debian:stable-slim

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
       ffmpeg \
       libchromaprint-tools \
       ca-certificates \
    && rm -rf /var/lib/apt/lists/*

RUN groupadd --gid 10001 kodoro \
    && useradd \
       --uid 10001 \
       --gid 10001 \
       --no-create-home \
       kodoro

WORKDIR /work

USER 10001:10001

CMD ["ffmpeg", "-version"]
