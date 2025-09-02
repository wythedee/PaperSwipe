import fitz  # PyMuPDF
import requests
import os
import io
from PIL import Image
from urllib.parse import urlparse

# Ensure the output directory exists
output_dir = os.path.join(os.path.dirname(__file__), 'static', 'images')
os.makedirs(output_dir, exist_ok=True)

MIN_IMG_WIDTH = 100
MIN_IMG_HEIGHT = 50

def is_solid_color(image_bytes):
    try:
        img = Image.open(io.BytesIO(image_bytes))
        extrema = img.convert("L").getextrema()
        return extrema[0] + 10 >= extrema[1]
    except Exception:
        return True

def get_full_text_from_pdf(pdf_bytes, max_pages=5):
    full_text = ""
    try:
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        for page_num in range(min(len(doc), max_pages)):
            full_text += doc[page_num].get_text()
        doc.close()
    except Exception as e:
        print(f"Error extracting text from PDF: {e}")
    return full_text

def extract_images_from_pdf(pdf_bytes, pdf_filename_prefix, n=3):
    try:
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        valid_images = []
        for page_num in range(len(doc)):
            image_list = doc.get_page_images(page_num)
            for image_index, img in enumerate(image_list):
                xref = img[0]
                base_image = doc.extract_image(xref)
                width, height = base_image["width"], base_image["height"]
                if width < MIN_IMG_WIDTH or height < MIN_IMG_HEIGHT:
                    continue
                image_bytes_data = base_image["image"]
                if is_solid_color(image_bytes_data):
                    continue
                score = width * height
                image_ext = base_image["ext"]
                image_filename = f"{pdf_filename_prefix}_p{page_num}_img{image_index}.{image_ext}"
                valid_images.append({'score': score, 'filename': image_filename, 'bytes': image_bytes_data})
        
        valid_images.sort(key=lambda x: x['score'], reverse=True)
        top_images = valid_images[:n]

        image_paths = []
        for img_data in top_images:
            image_path = os.path.join(output_dir, img_data['filename'])
            with open(image_path, "wb") as f:
                f.write(img_data['bytes'])
            web_path = f"/static/images/{img_data['filename']}"
            image_paths.append(web_path)
        
        doc.close()
        return image_paths
    except Exception as e:
        print(f"An error occurred during image extraction: {e}")
        return []
