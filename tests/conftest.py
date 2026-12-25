import os
import tempfile

# Must be set before the backend is imported, so tests never touch real photos or records.
os.environ["RESTORAI_DATA_DIR"] = tempfile.mkdtemp(prefix="restorai-test-")
os.environ["RESTORAI_ADMIN_TOKEN"] = "test-token"
