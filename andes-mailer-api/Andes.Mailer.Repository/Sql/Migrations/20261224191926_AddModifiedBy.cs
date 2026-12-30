using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Andes.Mailer.Repository.Sql.Migrations;

/// <inheritdoc />
public partial class _20261224191926_AddModifiedBy : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // The default is the system user by hand, in place of the scaffolded empty id, which the foreign keys would reject. Existing rows
        // become the system user's, because nothing recorded who changed them.
        migrationBuilder.AddColumn<Guid>(
            name: "ModifiedById",
            schema: "Core",
            table: "User",
            type: "uniqueidentifier",
            nullable: false,
            defaultValue: new Guid("00000000-0000-0000-0000-000000000001"));

        migrationBuilder.AddColumn<Guid>(
            name: "ModifiedById",
            schema: "Core",
            table: "TeamMember",
            type: "uniqueidentifier",
            nullable: false,
            defaultValue: new Guid("00000000-0000-0000-0000-000000000001"));

        migrationBuilder.AddColumn<Guid>(
            name: "ModifiedById",
            schema: "Core",
            table: "Team",
            type: "uniqueidentifier",
            nullable: false,
            defaultValue: new Guid("00000000-0000-0000-0000-000000000001"));

        migrationBuilder.AddColumn<Guid>(
            name: "ModifiedById",
            schema: "Core",
            table: "EmailTemplateAttachment",
            type: "uniqueidentifier",
            nullable: false,
            defaultValue: new Guid("00000000-0000-0000-0000-000000000001"));

        migrationBuilder.AddColumn<Guid>(
            name: "ModifiedById",
            schema: "Core",
            table: "EmailTemplate",
            type: "uniqueidentifier",
            nullable: false,
            defaultValue: new Guid("00000000-0000-0000-0000-000000000001"));

        migrationBuilder.AddColumn<Guid>(
            name: "ModifiedById",
            schema: "Core",
            table: "EmailDelivery",
            type: "uniqueidentifier",
            nullable: false,
            defaultValue: new Guid("00000000-0000-0000-0000-000000000001"));

        migrationBuilder.AddColumn<Guid>(
            name: "ModifiedById",
            schema: "Core",
            table: "EmailAttachment",
            type: "uniqueidentifier",
            nullable: false,
            defaultValue: new Guid("00000000-0000-0000-0000-000000000001"));

        migrationBuilder.AddColumn<Guid>(
            name: "ModifiedById",
            schema: "Core",
            table: "Email",
            type: "uniqueidentifier",
            nullable: false,
            defaultValue: new Guid("00000000-0000-0000-0000-000000000001"));

        migrationBuilder.AddColumn<Guid>(
            name: "ModifiedById",
            schema: "Core",
            table: "ContactGroupMember",
            type: "uniqueidentifier",
            nullable: false,
            defaultValue: new Guid("00000000-0000-0000-0000-000000000001"));

        migrationBuilder.AddColumn<Guid>(
            name: "ModifiedById",
            schema: "Core",
            table: "ContactGroup",
            type: "uniqueidentifier",
            nullable: false,
            defaultValue: new Guid("00000000-0000-0000-0000-000000000001"));

        migrationBuilder.UpdateData(
            schema: "Core",
            table: "User",
            keyColumn: "Id",
            keyValue: new Guid("00000000-0000-0000-0000-000000000001"),
            column: "ModifiedById",
            value: new Guid("00000000-0000-0000-0000-000000000001"));

        migrationBuilder.CreateIndex(
            name: "IX_User_ModifiedById",
            schema: "Core",
            table: "User",
            column: "ModifiedById");

        migrationBuilder.CreateIndex(
            name: "IX_TeamMember_ModifiedById",
            schema: "Core",
            table: "TeamMember",
            column: "ModifiedById");

        migrationBuilder.CreateIndex(
            name: "IX_Team_ModifiedById",
            schema: "Core",
            table: "Team",
            column: "ModifiedById");

        migrationBuilder.CreateIndex(
            name: "IX_EmailTemplateAttachment_ModifiedById",
            schema: "Core",
            table: "EmailTemplateAttachment",
            column: "ModifiedById");

        migrationBuilder.CreateIndex(
            name: "IX_EmailTemplate_ModifiedById",
            schema: "Core",
            table: "EmailTemplate",
            column: "ModifiedById");

        migrationBuilder.CreateIndex(
            name: "IX_EmailDelivery_ModifiedById",
            schema: "Core",
            table: "EmailDelivery",
            column: "ModifiedById");

        migrationBuilder.CreateIndex(
            name: "IX_EmailAttachment_ModifiedById",
            schema: "Core",
            table: "EmailAttachment",
            column: "ModifiedById");

        migrationBuilder.CreateIndex(
            name: "IX_Email_ModifiedById",
            schema: "Core",
            table: "Email",
            column: "ModifiedById");

        migrationBuilder.CreateIndex(
            name: "IX_ContactGroupMember_ModifiedById",
            schema: "Core",
            table: "ContactGroupMember",
            column: "ModifiedById");

        migrationBuilder.CreateIndex(
            name: "IX_ContactGroup_ModifiedById",
            schema: "Core",
            table: "ContactGroup",
            column: "ModifiedById");

        migrationBuilder.AddForeignKey(
            name: "FK_ContactGroup_User_ModifiedById",
            schema: "Core",
            table: "ContactGroup",
            column: "ModifiedById",
            principalSchema: "Core",
            principalTable: "User",
            principalColumn: "Id",
            onDelete: ReferentialAction.Restrict);

        migrationBuilder.AddForeignKey(
            name: "FK_ContactGroupMember_User_ModifiedById",
            schema: "Core",
            table: "ContactGroupMember",
            column: "ModifiedById",
            principalSchema: "Core",
            principalTable: "User",
            principalColumn: "Id",
            onDelete: ReferentialAction.Restrict);

        migrationBuilder.AddForeignKey(
            name: "FK_Email_User_ModifiedById",
            schema: "Core",
            table: "Email",
            column: "ModifiedById",
            principalSchema: "Core",
            principalTable: "User",
            principalColumn: "Id",
            onDelete: ReferentialAction.Restrict);

        migrationBuilder.AddForeignKey(
            name: "FK_EmailAttachment_User_ModifiedById",
            schema: "Core",
            table: "EmailAttachment",
            column: "ModifiedById",
            principalSchema: "Core",
            principalTable: "User",
            principalColumn: "Id",
            onDelete: ReferentialAction.Restrict);

        migrationBuilder.AddForeignKey(
            name: "FK_EmailDelivery_User_ModifiedById",
            schema: "Core",
            table: "EmailDelivery",
            column: "ModifiedById",
            principalSchema: "Core",
            principalTable: "User",
            principalColumn: "Id",
            onDelete: ReferentialAction.Restrict);

        migrationBuilder.AddForeignKey(
            name: "FK_EmailTemplate_User_ModifiedById",
            schema: "Core",
            table: "EmailTemplate",
            column: "ModifiedById",
            principalSchema: "Core",
            principalTable: "User",
            principalColumn: "Id",
            onDelete: ReferentialAction.Restrict);

        migrationBuilder.AddForeignKey(
            name: "FK_EmailTemplateAttachment_User_ModifiedById",
            schema: "Core",
            table: "EmailTemplateAttachment",
            column: "ModifiedById",
            principalSchema: "Core",
            principalTable: "User",
            principalColumn: "Id",
            onDelete: ReferentialAction.Restrict);

        migrationBuilder.AddForeignKey(
            name: "FK_Team_User_ModifiedById",
            schema: "Core",
            table: "Team",
            column: "ModifiedById",
            principalSchema: "Core",
            principalTable: "User",
            principalColumn: "Id",
            onDelete: ReferentialAction.Restrict);

        migrationBuilder.AddForeignKey(
            name: "FK_TeamMember_User_ModifiedById",
            schema: "Core",
            table: "TeamMember",
            column: "ModifiedById",
            principalSchema: "Core",
            principalTable: "User",
            principalColumn: "Id",
            onDelete: ReferentialAction.Restrict);

        migrationBuilder.AddForeignKey(
            name: "FK_User_User_ModifiedById",
            schema: "Core",
            table: "User",
            column: "ModifiedById",
            principalSchema: "Core",
            principalTable: "User",
            principalColumn: "Id",
            onDelete: ReferentialAction.Restrict);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropForeignKey(
            name: "FK_ContactGroup_User_ModifiedById",
            schema: "Core",
            table: "ContactGroup");

        migrationBuilder.DropForeignKey(
            name: "FK_ContactGroupMember_User_ModifiedById",
            schema: "Core",
            table: "ContactGroupMember");

        migrationBuilder.DropForeignKey(
            name: "FK_Email_User_ModifiedById",
            schema: "Core",
            table: "Email");

        migrationBuilder.DropForeignKey(
            name: "FK_EmailAttachment_User_ModifiedById",
            schema: "Core",
            table: "EmailAttachment");

        migrationBuilder.DropForeignKey(
            name: "FK_EmailDelivery_User_ModifiedById",
            schema: "Core",
            table: "EmailDelivery");

        migrationBuilder.DropForeignKey(
            name: "FK_EmailTemplate_User_ModifiedById",
            schema: "Core",
            table: "EmailTemplate");

        migrationBuilder.DropForeignKey(
            name: "FK_EmailTemplateAttachment_User_ModifiedById",
            schema: "Core",
            table: "EmailTemplateAttachment");

        migrationBuilder.DropForeignKey(
            name: "FK_Team_User_ModifiedById",
            schema: "Core",
            table: "Team");

        migrationBuilder.DropForeignKey(
            name: "FK_TeamMember_User_ModifiedById",
            schema: "Core",
            table: "TeamMember");

        migrationBuilder.DropForeignKey(
            name: "FK_User_User_ModifiedById",
            schema: "Core",
            table: "User");

        migrationBuilder.DropIndex(
            name: "IX_User_ModifiedById",
            schema: "Core",
            table: "User");

        migrationBuilder.DropIndex(
            name: "IX_TeamMember_ModifiedById",
            schema: "Core",
            table: "TeamMember");

        migrationBuilder.DropIndex(
            name: "IX_Team_ModifiedById",
            schema: "Core",
            table: "Team");

        migrationBuilder.DropIndex(
            name: "IX_EmailTemplateAttachment_ModifiedById",
            schema: "Core",
            table: "EmailTemplateAttachment");

        migrationBuilder.DropIndex(
            name: "IX_EmailTemplate_ModifiedById",
            schema: "Core",
            table: "EmailTemplate");

        migrationBuilder.DropIndex(
            name: "IX_EmailDelivery_ModifiedById",
            schema: "Core",
            table: "EmailDelivery");

        migrationBuilder.DropIndex(
            name: "IX_EmailAttachment_ModifiedById",
            schema: "Core",
            table: "EmailAttachment");

        migrationBuilder.DropIndex(
            name: "IX_Email_ModifiedById",
            schema: "Core",
            table: "Email");

        migrationBuilder.DropIndex(
            name: "IX_ContactGroupMember_ModifiedById",
            schema: "Core",
            table: "ContactGroupMember");

        migrationBuilder.DropIndex(
            name: "IX_ContactGroup_ModifiedById",
            schema: "Core",
            table: "ContactGroup");

        migrationBuilder.DropColumn(
            name: "ModifiedById",
            schema: "Core",
            table: "User");

        migrationBuilder.DropColumn(
            name: "ModifiedById",
            schema: "Core",
            table: "TeamMember");

        migrationBuilder.DropColumn(
            name: "ModifiedById",
            schema: "Core",
            table: "Team");

        migrationBuilder.DropColumn(
            name: "ModifiedById",
            schema: "Core",
            table: "EmailTemplateAttachment");

        migrationBuilder.DropColumn(
            name: "ModifiedById",
            schema: "Core",
            table: "EmailTemplate");

        migrationBuilder.DropColumn(
            name: "ModifiedById",
            schema: "Core",
            table: "EmailDelivery");

        migrationBuilder.DropColumn(
            name: "ModifiedById",
            schema: "Core",
            table: "EmailAttachment");

        migrationBuilder.DropColumn(
            name: "ModifiedById",
            schema: "Core",
            table: "Email");

        migrationBuilder.DropColumn(
            name: "ModifiedById",
            schema: "Core",
            table: "ContactGroupMember");

        migrationBuilder.DropColumn(
            name: "ModifiedById",
            schema: "Core",
            table: "ContactGroup");
    }
}
