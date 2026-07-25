# ---------------------------------------------------------------------------
# Database setup/teardown
# ---------------------------------------------------------------------------
# Use the recommended async engine pattern for metadata creation and drop.
# This runs once per test session, ensuring a clean schema.
@pytest.fixture(scope="session", autouse=True)
async def setup_db():
    # Create all tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    # Drop all tables after the session finishes
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)

# ---------------------------------------------------------------------------
# Per‑test isolation
# ---------------------------------------------------------------------------
# Re‑create a clean database for each test function to avoid shared mutable state.
# Transaction rollback for async sessions is non‑trivial, so we opt for this approach.
@pytest.fixture(autouse=True)
async def reset_db():
    # Drop and recreate tables before each test
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    yield
    # No explicit teardown needed; next test will reset again.

# ---------------------------------------------------------------------------
# Async HTTP client fixture
# ---------------------------------------------------------------------------
@pytest.fixture
async def client():
    """Async HTTP client for FastAPI tests."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

# ---------------------------------------------------------------------------
# Helper to create a user directly in the DB
# ---------------------------------------------------------------------------
async def _create_user(username: str, password: str, role: str) -> User:
    async with async_session() as session:
        async with session.begin():
            user = User(
                username=username,
                password_hash=hash_password(password),
                role=role,
            )
            session.add(user)
            await session.flush()
            await session.refresh(user)
            return user

# ---------------------------------------------------------------------------
# User fixtures (analyst & admin)
# ---------------------------------------------------------------------------
@pytest.fixture
async def analyst_user():
    uname = f"analyst_{uuid.uuid4().hex[:6]}"
    user = await _create_user(uname, "AnalystPass123", "analyst")
    return user

@pytest.fixture
async def admin_user():
    uname = f"admin_{uuid.uuid4().hex[:6]}"
    user = await _create_user(uname, "AdminPass123", "admin")
    return user

# ---------------------------------------------------------------------------
# JWT token fixtures with explicit response validation
# ---------------------------------------------------------------------------
@pytest.fixture
async def analyst_token(client: AsyncClient, analyst_user: User) -> str:
    resp = await client.post(
        "/api/auth/login",
        json={"username": analyst_user.username, "password": "AnalystPass123"},
    )
    assert resp.status_code == 200, "Login should succeed"
    data = resp.json()
    assert data["token_type"] == "bearer", "Token type must be 'bearer'"
    return data["access_token"]

@pytest.fixture
async def admin_token(client: AsyncClient, admin_user: User) -> str:
    resp = await client.post(
        "/api/auth/login",
        json={"username": admin_user.username, "password": "AdminPass123"},
    )
    assert resp.status_code == 200, "Admin login should succeed"
    data = resp.json()
    assert data["token_type"] == "bearer", "Token type must be 'bearer'"
    return data["access_token"]

# ---------------------------------------------------------------------------
# Authorization header helpers
# ---------------------------------------------------------------------------
@pytest.fixture
def auth_headers(analyst_token: str):
    return {"Authorization": f"Bearer {analyst_token}"}

@pytest.fixture
def admin_auth_headers(admin_token: str):
    return {"Authorization": f"Bearer {admin_token}"}

# ---------------------------------------------------------------------------
# Authenticated client fixtures – update headers for each request
# ---------------------------------------------------------------------------
@pytest.fixture
async def auth_client(client: AsyncClient, auth_headers: dict):
    client.headers.update(auth_headers)
    return client

@pytest.fixture
async def admin_auth_client(client: AsyncClient, admin_auth_headers: dict):
    client.headers.update(admin_auth_headers)
    return client
