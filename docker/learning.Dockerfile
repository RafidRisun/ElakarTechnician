FROM python:3.12-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr tesseract-ocr-ben tesseract-ocr-eng \
    && rm -rf /var/lib/apt/lists/* \
    && install -d -o 1654 -g 1654 /data/books
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY assessment.py book_import.py conceptual.py runtime_config.py retrieval.py service.py sources.py store.py ./
USER 1654:1654
ENTRYPOINT ["python", "-B", "-u", "service.py"]
