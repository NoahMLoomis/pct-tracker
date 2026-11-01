FROM alpine:3.22
# Keep in sync with POCKETBASE_VERSION in scripts/get-pocketbase.mjs.
ARG PB_VERSION=0.40.4
RUN apk add --no-cache ca-certificates \
	&& wget -qO /tmp/pb.zip "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_amd64.zip" \
	&& unzip /tmp/pb.zip pocketbase -d /pb \
	&& rm /tmp/pb.zip
WORKDIR /pb
COPY pb_migrations ./pb_migrations
EXPOSE 8090
# Same startup as scripts/lib/pb.mjs prepareDatabase(): migrate, ensure the app's superuser, serve.
CMD ["sh", "-c", "./pocketbase migrate up && ./pocketbase superuser upsert \"$POCKETBASE_SUPERUSER_EMAIL\" \"$POCKETBASE_SUPERUSER_PASSWORD\" && exec ./pocketbase serve --http=0.0.0.0:8090"]
