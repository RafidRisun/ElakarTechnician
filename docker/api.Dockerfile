FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY backend/ElakarTechnician.Api/*.csproj ElakarTechnician.Api/
COPY backend/ElakarTechnician.Application/*.csproj ElakarTechnician.Application/
COPY backend/ElakarTechnician.Domain/*.csproj ElakarTechnician.Domain/
COPY backend/ElakarTechnician.Infrastructure/*.csproj ElakarTechnician.Infrastructure/
RUN dotnet restore ElakarTechnician.Api
COPY backend/ElakarTechnician.Api/ ElakarTechnician.Api/
COPY backend/ElakarTechnician.Application/ ElakarTechnician.Application/
COPY backend/ElakarTechnician.Domain/ ElakarTechnician.Domain/
COPY backend/ElakarTechnician.Infrastructure/ ElakarTechnician.Infrastructure/
RUN dotnet publish ElakarTechnician.Api -c Release --no-restore -o /publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS test
WORKDIR /tests
RUN apt-get update && apt-get install -y --no-install-recommends python3 postgresql-client \
    && rm -rf /var/lib/apt/lists/* && install -d -o app -g app .local
COPY --from=build /publish/ backend/ElakarTechnician.Api/
COPY scripts/test-api.py scripts/safety_pilot_fixture.py scripts/
USER app
ENV ELAKAR_TEST_API_DLL=/tests/backend/ElakarTechnician.Api/ElakarTechnician.Api.dll
ENTRYPOINT ["python3", "-B", "scripts/test-api.py"]

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
COPY --from=build /publish/ ./
RUN mkdir -p wwwroot/uploads wwwroot/course-assets /data/books /data/admin \
    && chown app:app wwwroot/uploads wwwroot/course-assets /data/books /data/admin \
    && chmod 700 /data/admin
USER app
ENTRYPOINT ["dotnet", "ElakarTechnician.Api.dll"]
