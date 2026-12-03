import { Entity, PrimaryGeneratedColumn, Column, JoinColumn, ManyToOne, BeforeInsert, BeforeUpdate } from "typeorm"
import { Situations } from "./Situations.js";

@Entity("users")
export class Users {
    @PrimaryGeneratedColumn()
    id!: number

    @Column({ type : "varchar", unique: true})
    name!: string

    @Column({ type: "varchar", unique: true })
    email!: string

     @Column({ type: "varchar", unique: true, nullable: true })
    recoverPassword!: string | null

    // select: false → a senha não vem nas consultas (find, findOneBy...), só se pedir explicitamente
    @Column({ type: "varchar", select: false })
    password!: string

    @ManyToOne(() => Situations, (situation) => situation.users)
    @JoinColumn({ name: "situation_id" })
    situation!: Situations;

    @Column({ type: "timestamp", default: () => "CURRENT_TIMESTAMP" })
    createdAt!: string;

    @Column({ type: "timestamp", default: () => "CURRENT_TIMESTAMP", onUpdate: "CURRENT_TIMESTAMP" })
    updatedAt!: string;

    @BeforeInsert()
    @BeforeUpdate()
    async hashPassword(): Promise<void> {
        if (this.password) {
            const bcrypt = await import("bcryptjs");
            this.password = await bcrypt.hash(this.password, 10);
        }
    }

    //Método para comparar a senha informada com a senha armazenada no banco de dados (hash)
    async comparePassword(password: string): Promise<boolean> {
        const bcrypt = await import("bcryptjs");
        return bcrypt.compare(password, this.password);
    }
}