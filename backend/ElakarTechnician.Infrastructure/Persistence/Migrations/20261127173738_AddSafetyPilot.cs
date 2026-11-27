using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ElakarTechnician.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddSafetyPilot : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "safety_pilot_sessions",
                columns: table => new
                {
                    provider_id = table.Column<Guid>(type: "uuid", nullable: false),
                    version = table.Column<Guid>(type: "uuid", nullable: false),
                    conversation = table.Column<string>(type: "jsonb", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_safety_pilot_sessions", x => x.provider_id);
                    table.ForeignKey(
                        name: "FK_safety_pilot_sessions_providers_provider_id",
                        column: x => x.provider_id,
                        principalTable: "providers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "safety_pilot_sessions");
        }
    }
}
