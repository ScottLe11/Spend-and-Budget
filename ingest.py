import csv
import hashlib
from decimal import Decimal
from datetime import datetime
import sqlite3
from typing import TextIO
import io

def make_cost_cents(num: str):
    cost = num.replace(",", "").strip('-')
    cost = int((Decimal(cost) * 100).to_integral_value())
    return cost
def make_tx_hash(date: str, seller:str , cost:int):
    payload = f"{date}|{seller}|{cost}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()
    

def ingest_csv_stream(file: TextIO | str, conn):
    
    insert_count = 0
    skipped_count = 0

    text_stream = io.StringIO(file) if isinstance(file, str) else file
    reader = csv.DictReader(text_stream) 
    for row in reader:
        merchant = row["Description"]
        transaction_date =  datetime.strptime(row["Transaction Date"].strip(), "%m/%d/%Y").date().isoformat() #row["Transaction Date"]
        category = row["Category"] or "uncategorized"
        #cost = row["Amount"].replace(",", "").strip('-')
        cost = make_cost_cents(row["Amount"])
        cost = int((Decimal(cost) * 100).to_integral_value())
        tx_hash = make_tx_hash(transaction_date, merchant, cost) 
        print(f"Description: {merchant}, Cost: {cost}")

        cursor = conn.execute(
            """
            INSERT or IGNORE INTO transactions
                (category, merchant, cost, purchased_on, tx_hash)
            VALUES(?, ?, ?, ?, ?)
            
            """,

            (category, merchant, cost, transaction_date, tx_hash),

        )
        if cursor.rowcount == 1:
            insert_count += 1
        else:
            skipped_count += 1
    conn.commit()
    return {"successful inserts": {insert_count}, "skips": {skipped_count}}
    print(f"successful inserts: {insert_count}. skips: {skipped_count}") 