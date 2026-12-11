FROM python:3.11-slim

WORKDIR /app

COPY app.py .

RUN mkdir -p /var/log/redis-decoy

EXPOSE 6379

CMD ["python", "app.py"]
