FROM python:3.11-slim

WORKDIR /app

COPY app.py .

RUN mkdir -p /var/log/ftp-decoy

EXPOSE 21

CMD ["python", "app.py"]
