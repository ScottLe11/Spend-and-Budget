import csv
import hashlib
from decimal import Decimal
from datetime import datetime
import sqlite3
from typing import TextIO
import io

Food_Category = {"Food & Drink", "Dining"}
Travel_Category = {"Airfare", "Lodging", "Car Rental", "Other Travel"}
Transportation_Category = {"Gas", "Automotive", "Gas/Automotive", "Other Services"}
Bill_Category = {"Utilities", "Internet", "Phone/Cable", "Insurance"}
Health_Category = {"Health & Wellness", "Health Care"}
Services_Category = {"Professional Services", "Personal", 
                     "Education", "Other Services", 
                     "Merchandise", "Shopping"
                     "Internet"}


def make_cost_cents(num: str) -> int:
    if not num:
        return 0
    cost = num.replace(",", "").strip('-')
    cost = int((Decimal(cost) * 100).to_integral_value())
    return cost
def make_tx_hash(user_id: int, date: str, seller:str , cost:int):
    payload = f"{date}|{seller}|{cost}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()

def normalize_category(category):
    if category in Food_Category:
        return "Food & Drink"
    elif category in Travel_Category or category in Transportation_Category:
        return "Travel"
    elif category in Health_Category:
        return "Health"
    elif category in Services_Category:
        return "Shopping"
    elif category:
        return category
    else:
        return "uncategorized"

def normalize_date_time(date_str):
    formats = ["%m/%d/%Y", "%Y-%m-%d", "%m/%d/%y"]
    for format in formats:
        try:
            return datetime.strptime(date_str.strip(), format).date().isoformat()
        except ValueError:
            continue
    raise ValueError(f"Unsupported date format")



def ingest_csv_stream(file: TextIO | str, conn, user_id: int):
    
    insert_count = 0
    skipped_count = 0

    text_stream = io.StringIO(file) if isinstance(file, str) else file
    reader = csv.DictReader(text_stream) 
    for row in reader:
        merchant = row["Description"]
        transaction_date =  normalize_date_time(row["Transaction Date"]) #row["Transaction Date"]
        category = normalize_category(row["Category"])
        #cost = row["Amount"].replace(",", "").strip('-')
        cost = 0
        if reader.fieldnames and "Amount" in reader.fieldnames:
            cost = make_cost_cents(row["Amount"])
        else:
            cost = make_cost_cents(row["Debit"])
        if cost == 0:
            continue
        tx_hash = make_tx_hash(user_id, transaction_date, merchant, cost) 
        print(f"Description: {merchant}, Cost: {cost}")

        cursor = conn.execute(
            """
            INSERT or IGNORE INTO transactions
                (user_id, category, merchant, cost, purchased_on, tx_hash)
            VALUES(?, ?, ?, ?, ?, ?)
            
            """,

            (user_id, category, merchant, cost, transaction_date, tx_hash),

        )
        if cursor.rowcount == 1:
            insert_count += 1
        else:
            skipped_count += 1
    conn.commit()
    return {"successful inserts": {insert_count}, "skips": {skipped_count}}
    print(f"successful inserts: {insert_count}. skips: {skipped_count}") 