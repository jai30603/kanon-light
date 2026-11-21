export class AcademyBusinessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AcademyBusinessError";
  }
}
