import csv
import os

csv_path = r"C:\Users\santh\Downloads\urban\UrbanSound8K.csv"
base_dir = r"C:\Users\santh\Downloads\urban"

class_counts = {}
siren_files = []

with open(csv_path, "r", encoding="utf-8") as f:
    reader = csv.DictReader(f)
    for row in reader:
        c_name = row["class"]
        class_counts[c_name] = class_counts.get(c_name, 0) + 1
        if c_name == "siren":
            fold_str = "fold" + str(row["fold"])
            fname = row["slice_file_name"]
            path = os.path.join(base_dir, fold_str, fname)
            if os.path.exists(path):
                siren_files.append((path, row))

print("UrbanSound8K Class Counts:")
for k, v in class_counts.items():
    print(f"  {k}: {v}")

print(f"\nTotal Siren rows in CSV: {class_counts.get('siren', 0)}")
print(f"Total Siren WAV files found on disk: {len(siren_files)}")

if siren_files:
    print("\nFirst 3 Siren files:")
    for path, row in siren_files[:3]:
        print("  - Path:", path)
        print("    Meta:", row)
