import pytest
import pytest_asyncio
import uuid
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.database import async_session, engine, Base
from app.auth import hash_password
from app.models import User

# --- Database setup / teardown (session scoped) ---
@pytest_asyncio.fixture(scope="session", autouse=True)
async def setup_db():
    """Create all tables once for the test session using the async engine pattern."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)

# --- Per‑test isolation ---
# Re‑create a clean schema before each test function to avoid shared mutable state.
@pytest_asyncio.fixture(autouse=True)
async def reset_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    yield

# --- Async HTTP client fixture ---
@pytest_asyncio.fixture
async def client():
    """Provide an AsyncClient bound to the FastAPI app for HTTP requests."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

# --- Helper to create a user directly in the DB ---
async def _create_user(username: str, password: str, role: str) -> User:
    async with async_session() as session:
        async with session.begin():
            user = User(
                username=username,
                hashed_password=hash_password(password),
                role=role,
            )
            session.add(user)
            await session.flush()
            await session.refresh(user)
            return user

# --- Role‑specific user fixtures ---
@pytest_asyncio.fixture
async def analyst_user():
    uname = f"analyst_{uuid.uuid4().hex[:6]}"
    return await _create_user(uname, "AnalystPass123", "analyst")

@pytest_asyncio.fixture
async def admin_user():
    uname = f"admin_{uuid.uuid4().hex[:6]}"
    return await _create_user(uname, "AdminPass123", "admin")

@pytest_asyncio.fixture
async def manager_user():
    uname = f"manager_{uuid.uuid4().hex[:6]}"
    return await _create_user(uname, "ManagerPass123", "manager")

# --- JWT token fixtures with strict validation ---
@pytest_asyncio.fixture
async def analyst_token(client: AsyncClient, analyst_user: User) -> str:
    resp = await client.post(
        "/api/auth/login",
        json={"username": analyst_user.username, "password": "AnalystPass123"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "access_token" in data
    assert data.get("token_type") == "bearer"
    return data["access_token"]

@pytest_asyncio.fixture
async def admin_token(client: AsyncClient, admin_user: User) -> str:
    resp = await client.post(
        "/api/auth/login",
        json={"username": admin_user.username, "password": "AdminPass123"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "access_token" in data
    assert data.get("token_type") == "bearer"
    return data["access_token"]

@pytest_asyncio.fixture
async def manager_token(client: AsyncClient, manager_user: User) -> str:
    resp = await client.post(
        "/api/auth/login",
        json={"username": manager_user.username, "password": "ManagerPass123"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert "access_token" in data
    assert data.get("token_type") == "bearer"
    return data["access_token"]

# --- Header helpers for authenticated requests ---
@pytest.fixture
def analyst_headers(analyst_token: str):
    return {"Authorization": f"Bearer {analyst_token}"}

@pytest.fixture
def admin_headers(admin_token: str):
    return {"Authorization": f"Bearer {admin_token}"}

@pytest.fixture
def manager_headers(manager_token: str):
    return {"Authorization": f"Bearer {manager_token}"}

# --- Authenticated client fixtures (inject headers) ---
@pytest_asyncio.fixture
async def analyst_client(client: AsyncClient, analyst_headers: dict):
    client.headers.update(analyst_headers)
    return client

@pytest_asyncio.fixture
async def admin_client(client: AsyncClient, admin_headers: dict):
    client.headers.update(admin_headers)
    return client

@pytest_asyncio.fixture
async def manager_client(client: AsyncClient, manager_headers: dict):
    client.headers.update(manager_headers)
    return client
