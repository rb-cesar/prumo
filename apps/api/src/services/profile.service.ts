import type { Profile } from "@prumo/shared/schemas/profile.schema";
import type { ProfileRepository } from "../repositories/profile.repository.ts";

/** O perfil da pessoa, para as telas e para a Yuna. */
export class ProfileService {
  private readonly profileRepository: ProfileRepository;

  constructor(profileRepository: ProfileRepository) {
    this.profileRepository = profileRepository;
  }

  read(): Promise<Profile> {
    return this.profileRepository.find();
  }

  save(profile: Profile): Promise<void> {
    return this.profileRepository.save(profile);
  }
}
