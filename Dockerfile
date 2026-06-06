FROM node:22

RUN apt-get update && apt-get install -y \
  apache2-utils \
  && rm -rf /var/lib/apt/lists/*

RUN yarn global add htpasswd@2.4.6

WORKDIR /app

COPY . /app

RUN yarn install

CMD ["sh", "run.sh"]
